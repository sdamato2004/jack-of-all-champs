const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { HasagiClient } = require("@hasagi/core");

const JACK_OF_ALL_CHAMPS_ID = "401106";
const CHALLENGES_ENDPOINT = "/lol-challenges/v1/challenges/local-player";
const RECOMMENDED_POSITIONS_ENDPOINT =
  "/lol-perks/v1/recommended-champion-positions";

const POSITION_NAMES = {
  top: "Top",
  jungle: "Jungle",
  middle: "Middle",
  mid: "Middle",
  bottom: "Bottom",
  bot: "Bottom",
  utility: "Support",
  support: "Support",
};

function normalizePositions(positions) {
  if (!Array.isArray(positions)) {
    return [];
  }

  return [...new Set(
    positions
      .map((position) => POSITION_NAMES[String(position).toLowerCase()] ||
        String(position))
      .filter(Boolean),
  )];
}

async function getChampionData() {
  const versionsResponse = await fetch(
    "https://ddragon.leagueoflegends.com/api/versions.json",
  );
  if (!versionsResponse.ok) {
    throw new Error(
      `Could not get the current Data Dragon version (${versionsResponse.status}).`,
    );
  }

  const versions = await versionsResponse.json();
  const version = versions[0];
  if (typeof version !== "string") {
    throw new Error("Data Dragon did not return a current game version.");
  }

  const championsResponse = await fetch(
    `https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/champion.json`,
  );
  if (!championsResponse.ok) {
    throw new Error(
      `Could not get champion names from Data Dragon (${championsResponse.status}).`,
    );
  }

  const championsData = await championsResponse.json();
  if (!championsData.data || typeof championsData.data !== "object") {
    throw new Error("Data Dragon returned no champion data.");
  }

  return {
    version,
    champions: new Map(
      Object.values(championsData.data).map((champion) => [
        Number(champion.key),
        {
          name: champion.name,
          image: champion.image.full,
          roles: Array.isArray(champion.tags) ? champion.tags : [],
        },
      ]),
    ),
  };
}

async function getJackOfAllChampsData(lockfileContent) {
  if (!lockfileContent.trim()) {
    throw new Error("The specified League Client lockfile is empty.");
  }

  const client = new HasagiClient();
  try {
    await client.connect({
      authenticationStrategy: "lockfile",
      lockfile: lockfileContent,
      useWebSocket: false,
      maxConnectionAttempts: 1,
      readinessCheck: {
        endpoint: "/lol-gameflow/v1/gameflow-phase",
      },
    });

    const [phase, challenges, championData, recommendedPositions] =
      await Promise.all([
        client.request("get", "/lol-gameflow/v1/gameflow-phase"),
        client.request("get", CHALLENGES_ENDPOINT),
        getChampionData(),
        client.request("get", RECOMMENDED_POSITIONS_ENDPOINT),
      ]);

    const challenge = challenges[JACK_OF_ALL_CHAMPS_ID];
    if (!challenge) {
      throw new Error(
        `Challenge ${JACK_OF_ALL_CHAMPS_ID} was not returned for the local player.`,
      );
    }
    if (challenge.idListType !== "CHAMPION") {
      throw new Error(
        `Challenge ${JACK_OF_ALL_CHAMPS_ID} does not expose champion completion data.`,
      );
    }
    if (!Array.isArray(challenge.completedIds)) {
      throw new Error(
        `Challenge ${JACK_OF_ALL_CHAMPS_ID} did not return completed champion IDs.`,
      );
    }

    const completedChampionIds = new Set(challenge.completedIds);
    const availableChampionIds =
      Array.isArray(challenge.availableIds) && challenge.availableIds.length > 0
        ? challenge.availableIds
        : [...championData.champions.keys()];
    const missingChampions = availableChampionIds
      .filter((championId) => !completedChampionIds.has(championId))
      .map((championId) => ({
        id: championId,
        name:
          championData.champions.get(championId)?.name ||
          `Champion ID ${championId}`,
        roles: championData.champions.get(championId)?.roles || [],
        lanes: normalizePositions(
          recommendedPositions[String(championId)]?.recommendedPositions,
        ),
        image:
          championData.champions.get(championId)?.image &&
          `https://ddragon.leagueoflegends.com/cdn/${championData.version}/img/champion/${championData.champions.get(championId).image}`,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return {
      phase,
      progress: challenge.currentValue,
      completedCount: completedChampionIds.size,
      missingCount: missingChampions.length,
      missingChampions,
    };
  } finally {
    client.disconnect();
  }
}

async function main() {
  const lockfilePath = "C:\\Riot Games\\League of Legends\\lockfile";
  const lockfileContent = await readFile(path.resolve(lockfilePath), "utf8");
  const result = await getJackOfAllChampsData(lockfileContent);
  console.log(`Connected to the League Client API. Gameflow phase: ${result.phase}`);
  console.log(
    `Jack of All Champs progress: ${result.progress}; ` +
    `${result.completedCount} champions completed.`,
  );
  console.log(`Champions still needing a win (${result.missingCount}):`);
  for (const champion of result.missingChampions) {
    console.log(`- ${champion.name}`);
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("Jack of All Champs lookup failed.");
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}

module.exports = { getJackOfAllChampsData };

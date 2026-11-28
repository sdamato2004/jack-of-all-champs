const refreshButton = document.querySelector("#refresh");
const searchInput = document.querySelector("#search");
const championGrid = document.querySelector("#champions");
const loading = document.querySelector("#loading");
const errorMessage = document.querySelector("#error");
const lockFileInput = document.querySelector("#lockfile");
const lockFileLabel = document.querySelector("#lockfile-label");
const roleFilter = document.querySelector("#role-filter");
const randomChampionButton = document.querySelector("#random-champion");
const clearSearchButton = document.querySelector("#clear");

let champions = [];
let activeRole = "All";

function getFilteredChampions() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const filtered = champions.filter((champion) => {
    const matchesRole =
      activeRole === "All" ||
      (Array.isArray(champion.lanes) && champion.lanes.includes(activeRole));
    return (
      matchesRole &&
      champion.name.toLocaleLowerCase().includes(query)
    );
  });
  return filtered;
}

function render() {
  filtered = getFilteredChampions();

  championGrid.replaceChildren(
    ...filtered.map((champion) => {
      const card = document.createElement("article");
      card.className = "champion-card";

      const image = document.createElement("img");
      image.src = champion.image;
      image.alt = champion.name;
      image.loading = "lazy";

      const name = document.createElement("h2");
      name.textContent = champion.name;

      const roleLabel = document.createElement("span");
      roleLabel.className = "role-label";
      roleLabel.textContent =
        Array.isArray(champion.lanes) && champion.lanes.length > 0
          ? champion.lanes.join(" / ")
          : "Lane unavailable";
      roleLabel.style.textWrap = "balance";

      card.append(image, name, roleLabel);
      return card;
    }),
  );
}

function updateRoleCounts() {
  const roles = [
    "All",
    "Top",
    "Jungle",
    "Middle",
    "Bottom",
    "Support",
  ];

  for (const role of roles) {
    const count = role === "All"
      ? champions.length
      : champions.filter(
        (champion) =>
          Array.isArray(champion.lanes) &&
          champion.lanes.includes(role),
      ).length;
    document.querySelector(`#count-${role}`).textContent = count;
  }
}

async function loadChampions() {
  refreshButton.disabled = true;
  loading.hidden = false;
  errorMessage.hidden = true;
  lockFileLabel.hidden = true;
  championGrid.replaceChildren();

  try {
    const response = await fetch("/api/missing-champions", {
      cache: "no-store",
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Could not load champion progress.");
    }

    champions = data.missingChampions;
    updateRoleCounts();
    document.querySelector("#completed").textContent =
      String(data.completedCount ?? "—");
    document.querySelector("#remaining").textContent =
      String(data.missingCount ?? champions.length);


    render();
  } catch (error) {
    errorMessage.textContent =
      error instanceof Error ? error.message : "Could not load champion progress.";
    errorMessage.hidden = false;
    lockFileLabel.hidden = false;
  } finally {
    loading.hidden = true;
    refreshButton.disabled = false;
  }
}

async function setLockfile() {
  const file = lockFileInput.files[0];
  if (!file) {
    return;
  }

  try {
    const response = await fetch("/set-lockfile", {
      method: "POST",
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
      },
      body: await file.text(),
    });
    if (!response.ok) {
      throw new Error((await response.text()) || "Could not set lockfile.");
    }
    await loadChampions();
  } catch (error) {
    errorMessage.textContent =
      error instanceof Error ? error.message : "Could not set lockfile.";
    errorMessage.hidden = false;
  }
}

lockFileInput.addEventListener("change", setLockfile);

searchInput.addEventListener("input", render);

refreshButton.addEventListener("click", loadChampions);

roleFilter.addEventListener("click", (event) => {
  const button = event.target.closest(".role-button");
  if (!button) {
    return;
  }

  roleFilter.querySelectorAll(".role-button").forEach((item) => {
    item.classList.toggle("active", item === button);
  });
  activeRole = button.dataset.role;
  render();
});

randomChampionButton.addEventListener("click", () => {

  searchInput.value = "";

  const filteredChampions = getFilteredChampions();
  if (filteredChampions.length === 0) {
    return;
  }

  const randomIndex = Math.floor(Math.random() * filteredChampions.length);
  const randomChampion = filteredChampions[randomIndex];

  searchInput.value = randomChampion.name;
  render();
});

clearSearchButton.addEventListener("click", () => {
  searchInput.value = "";
  render();
});

loadChampions();

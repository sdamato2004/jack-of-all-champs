const {
  copyFile,
  mkdir,
  mkdtemp,
  readdir,
  realpath,
  rm,
  stat,
  writeFile,
} = require("node:fs/promises");
const { execFileSync } = require("node:child_process");
const os = require("node:os");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..");
const outputDirectory = path.join(projectRoot, "dist");
const executablePath = path.join(outputDirectory, "JackOfAllChamps.exe");

async function addDirectoryAssets(directory, assetPrefix, assets) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const sourcePath = path.join(directory, entry.name);
    const assetKey = `${assetPrefix}/${entry.name}`.split(path.sep).join("/");

    if (entry.isDirectory()) {
      await addDirectoryAssets(sourcePath, assetKey, assets);
      continue;
    }

    if (entry.isFile()) {
      assets[assetKey] = sourcePath;
      continue;
    }

    if (entry.isSymbolicLink()) {
      const resolvedPath = await realpath(sourcePath);
      const resolvedStat = await stat(resolvedPath);
      if (resolvedStat.isDirectory()) {
        await addDirectoryAssets(resolvedPath, assetKey, assets);
      } else if (resolvedStat.isFile()) {
        assets[assetKey] = resolvedPath;
      }
    }
  }
}

async function main() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (process.platform !== "win32") {
    throw new Error("Build the Windows executable on Windows.");
  }
  if (major < 26 || (major === 26 && minor < 9)) {
    throw new Error("Building the executable requires Node.js 26.9 or newer.");
  }

  const temporaryDirectory = await mkdtemp(
    path.join(os.tmpdir(), "jack-of-all-champs-sea-"),
  );

  try {
    const assets = {};
    for (const directory of ["src", "public", "node_modules"]) {
      await addDirectoryAssets(
        path.join(projectRoot, directory),
        directory,
        assets,
      );
    }

    const entryPath = path.join(temporaryDirectory, "main.cjs");
    const configPath = path.join(temporaryDirectory, "sea-config.json");
    const temporaryExecutablePath = path.join(
      temporaryDirectory,
      "JackOfAllChamps.exe",
    );

    await writeFile(
      entryPath,
      'process.env.JACK_OF_ALL_CHAMPS_OPEN_BROWSER = "1";\n' +
        'require("./src/server.js");\n',
    );
    await writeFile(
      configPath,
      JSON.stringify(
        {
          main: entryPath,
          mainFormat: "commonjs",
          output: temporaryExecutablePath,
          useVfs: true,
          disableExperimentalSEAWarning: true,
          assets,
        },
        null,
        2,
      ),
    );

    execFileSync(process.execPath, ["--build-sea", configPath], {
      stdio: "inherit",
    });

    await mkdir(outputDirectory, { recursive: true });
    await copyFile(temporaryExecutablePath, executablePath);
    console.log(`Created ${executablePath}`);
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

# Jack of All Champs

A local League of Legends challenge tracker for the **Jack of All Champs**
challenge. It shows champions still needing a win, with lane filters, search,
progress counts, and a random-champion picker.

The app reads progress from the locally running League Client. Champion names
and portraits are loaded from Riot's Data Dragon service, so an internet
connection is needed for those assets and champion data.

## Requirements

To run from source:

- Windows
- Node.js 22 or newer and npm
- League of Legends installed, with the League Client running and logged in
- Internet access for Data Dragon

To run the prebuilt executable, Node.js and npm are not required. A web browser
and the running League Client are still required.

## Run from source

From the project directory, install dependencies and start the local server:

```powershell
npm install
npm start
```

Open <http://127.0.0.1:3000> in a browser. To use a different port in
PowerShell:

```powershell
$env:PORT = "3100"
npm start
```

Then open <http://127.0.0.1:3100>.

The server's default League Client lockfile path is
`C:\Riot Games\League of Legends\lockfile`.

## Build the Windows executable

Build on Windows with Node.js 26.9 or newer:

```powershell
npm install
npm run build:exe
```

The standalone executable is created at
`dist\JackOfAllChamps.exe`. It embeds the app, its dependencies, and the
`public` web files, so they do not need to be distributed separately.

To use it, run `JackOfAllChamps.exe`. It starts the local server and opens the
default browser to <http://127.0.0.1:3000>. If the port is occupied, set the
`PORT` environment variable before launching the executable; it will open the
address using that port.

## Using the tracker

- Use the role buttons to filter by lane.
- Search by champion name.
- Choose **Random** to select a random champion from the current filtered
  results.
- Choose **Clear** to clear the search.
- Choose **Refresh** to reload challenge progress.

## Lockfile note

The browser currently posts the selected lockfile's **contents**, but the
server's `/set-lockfile` handler still expects JSON containing a **path**.
Consequently, selecting a lockfile in the web app currently fails. The default
lookup may also fail if the League Client lockfile is not at the configured
path. This endpoint mismatch must be corrected in the server before lockfile
selection works.

The lockfile contains local authentication credentials. Do not share it or
include it in a distributed executable.

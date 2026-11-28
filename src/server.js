const http = require("node:http");
const { execFile } = require("node:child_process");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { getJackOfAllChampsData } = require("./index");

const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.resolve(__dirname, "../public");
const LOCKFILE_PATH = "C:\\Riot Games\\League of Legends\\lockfile";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

async function serveStatic(requestUrl, response) {
  const pathname = new URL(requestUrl, `http://${HOST}:${PORT}`).pathname;
  const requestedPath = pathname === "/" ? "/index.html" : pathname;
  const filePath = path.resolve(PUBLIC_DIR, `.${requestedPath}`);

  if (!filePath.startsWith(`${PUBLIC_DIR}${path.sep}`)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  try {
    const content = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": MIME_TYPES[path.extname(filePath)] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    response.end(content);
  } catch {
    response.writeHead(404);
    response.end("Not found");
  }
}

const server = http.createServer(async (request, response) => {
  const pathname = new URL(request.url, `http://${HOST}:${PORT}`).pathname;

  if (request.method === "GET" && pathname === "/api/missing-champions") {
    try {
      const data = await getJackOfAllChampsData(LOCKFILE_PATH);
      response.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      response.end(JSON.stringify(data));
    } catch (error) {
      response.writeHead(503, {
        "Content-Type": "application/json; charset=utf-8",
      });
      response.end(
        JSON.stringify({
          error:
            error instanceof Error
              ? error.message
              : "Could not read Jack of All Champs progress.",
        }),
      );
    }
    return;
  }

  if (request.method === "GET") {
    await serveStatic(request.url, response);
    return;
  }

  if (request.method === "POST" && pathname === "/set-lockfile") {
    let body = "";
    request.on("data", chunk => {
      body += chunk.toString();
    });
    request.on("end", () => {
      try {
        const data = JSON.parse(body);
        if (data.lockfilePath) {
          if (data.lockfilePath.endsWith("/lockfile")) {
            LOCKFILE_PATH = data.lockfilePath;
          } else {
            LOCKFILE_PATH = data.lockfilePath + "/lockfile";
          }
          response.writeHead(200);
          response.end("Lockfile path updated");
        } else {
          response.writeHead(400);
          response.end("Invalid request");
        }
      } catch {
        response.writeHead(400);
        response.end("Invalid JSON");
      }
    });
    return;
  }

  response.writeHead(405);
  response.end("Method not allowed");
});

server.listen(PORT, HOST, () => {
  const url = `http://${HOST}:${PORT}`;
  console.log(`Jack of All Champs web app: ${url}`);
  console.log(`Using lockfile: ${LOCKFILE_PATH}`);

  if (process.env.JACK_OF_ALL_CHAMPS_OPEN_BROWSER === "1") {
    execFile(
      "rundll32.exe",
      ["url.dll,FileProtocolHandler", url],
      error => {
        if (error) {
          console.error(`Could not open the default browser: ${error.message}`);
        }
      },
    );
  }
});

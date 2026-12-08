// Deploys the workspace on this machine with pm2, at the port set in scripts/package.mjs
// (3006).
//
//   npm run deploy                   build, package, then (re)start under pm2
//   npm run deploy -- --skip-build   redeploy the existing .next/ build without rebuilding
//
// The running copy lives in deploy/macos-workspace/. Each deploy replaces its code and
// keeps data/ (the database and uploaded images).
// (`npm run package` wipes release/ on every run, so the app can't run from there.)
//
// pm2 is a devDependency, so no global install is needed. Day to day:
//   npx pm2 logs macos-workspace     npx pm2 stop macos-workspace     npx pm2 ls
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const NAME = "macos-workspace";
const stage = path.join(root, "release", NAME);
const target = path.join(root, "deploy", NAME);
const KEEP = new Set(["data"]);
const pm2Bin = path.join(root, "node_modules", "pm2", "bin", "pm2");

function fail(message) {
  console.error(`\ndeploy: ${message}`);
  process.exit(1);
}
function step(message) { console.log(`\n▸ ${message}`); }
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function pm2(args, { quiet = false } = {}) {
  const result = spawnSync(process.execPath, [pm2Bin, ...args], { cwd: target, encoding: "utf8", stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit" });
  if (result.error) fail(`pm2 ${args[0]} failed: ${result.error.message}`);
  return result;
}
// The app's pm2 status ("online", "stopped", "errored", …), or null when pm2 doesn't know it.
function appStatus() {
  const { stdout } = pm2(["jlist"], { quiet: true });
  try { return JSON.parse(stdout.trim().split(/\r?\n/).at(-1)).find(app => app.name === NAME)?.pm2_env?.status ?? null; }
  catch { return null; }
}
const portFree = (port, host) => new Promise(resolve => {
  const server = net.createServer().once("error", () => resolve(false)).once("listening", () => server.close(() => resolve(true)));
  server.listen(port, host);
});
function printLogs() {
  console.error("\nLast log lines:");
  pm2(["logs", NAME, "--lines", "40", "--nostream"]);
}

if (!existsSync(pm2Bin)) fail("pm2 isn't installed in this project. Run npm install first.");

// 1. Build and package while the current version keeps serving.
const packageArgs = process.argv.slice(2).filter(arg => arg === "--skip-build");
const packaged = spawnSync(process.execPath, [path.join(root, "scripts", "package.mjs"), ...packageArgs], { cwd: root, stdio: "inherit" });
if (packaged.error || packaged.status !== 0) fail("packaging failed, so nothing was deployed. The running version is untouched.");

const { env } = createRequire(import.meta.url)(path.join(stage, "ecosystem.config.cjs")).apps[0];
const port = Number(env.PORT), host = env.HOST;
const url = `http://${host === "0.0.0.0" ? "127.0.0.1" : host}:${port}`;

// 2. Stop the running copy, so its files aren't replaced underneath it.
mkdirSync(target, { recursive: true });
const status = appStatus();
if (status) {
  step(`Stopping the running ${NAME}`);
  pm2(["delete", NAME], { quiet: true });
}
for (let waited = 0; !(await portFree(port, host)); waited += 500) {
  if (waited >= 15000) {
    fail(status
      ? `port ${port} is still in use after stopping ${NAME}. A leftover server process may hold it; end it in Task Manager (node.exe), then run npm run deploy again.`
      : `port ${port} is already in use by another program. Stop that program, or change PORT in scripts/package.mjs.`);
  }
  await sleep(500);
}

// 3. Replace the code, keeping data.
step(`Updating ${path.relative(root, target)}`);
for (const entry of readdirSync(target)) if (!KEEP.has(entry)) rmSync(path.join(target, entry), { recursive: true, force: true });
cpSync(stage, target, { recursive: true });

// 4. Start it under pm2 and wait until it answers.
step(`Starting ${NAME} with pm2 on ${url}`);
const started = pm2(["start", "ecosystem.config.cjs"]);
if (started.status !== 0) fail("pm2 couldn't start the app.");
const deadline = Date.now() + 60_000;
for (;;) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (response.ok) break;
  } catch { /* Not listening yet. */ }
  const now = appStatus();
  if (now === "errored" || now === "stopped" || Date.now() > deadline) {
    printLogs();
    fail(now === "errored" || now === "stopped" ? `${NAME} stopped while starting (${now}).` : `${NAME} didn't answer on ${url} within a minute.`);
  }
  await sleep(1000);
}

console.log(`
✔ Deployed: ${url}
  Logs:  npx pm2 logs ${NAME}
  Stop:  npx pm2 stop ${NAME}
  Data:  ${path.relative(root, path.join(target, "data"))}${path.sep} (kept between deploys)

pm2 keeps it running and restarts it if it crashes. To have pm2 bring it back after pm2
itself restarts, run npx pm2 save. That replaces pm2's saved list with the apps running now.`);

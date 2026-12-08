// Builds the workspace and packages only what's needed to run it into a zip:
//
//   release/<name>-<version>.zip
//     server.js, .next/, node_modules/   Next.js standalone server (no npm install needed)
//     public/       static files, byte-identical to the project's public/
//     drizzle/      database migrations, applied automatically on start
//     start.mjs     serves on 127.0.0.1
//     ecosystem.config.cjs   pm2 process file
//     start.cmd / start.sh, README.md
//
// The bundled SQLite driver is a native binary, so the package runs on the same OS
// and CPU type it was built on.
//
// Usage: npm run package                  build, then package
//        npm run package -- --skip-build   package the existing .next/ as is
//
// Only Node built-ins are used, so it runs the same on Windows, macOS and Linux.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";

const root = fileURLToPath(new URL("../", import.meta.url));
const at = (...parts) => path.join(root, ...parts);
const NAME = "macos-workspace";
const PORT = "3006"; // default for start.mjs and the pm2 file; `npm run deploy` serves here

const pkg = JSON.parse(readFileSync(at("package.json"), "utf8"));
const skipBuild = process.argv.includes("--skip-build");
const nextBin = at("node_modules", "next", "dist", "bin", "next");

function fail(message) {
  console.error(`\npackage: ${message}`);
  process.exit(1);
}
function step(message) { console.log(`\n▸ ${message}`); }

// 1. Build from a clean .next/, so chunks from removed apps can't ride along.
if (!skipBuild) {
  step("Building the app");
  rmSync(at(".next"), { recursive: true, force: true });
  const build = spawnSync(process.execPath, [nextBin, "build"], { cwd: root, stdio: "inherit" });
  if (build.error) fail(build.error.message);
  if (build.status !== 0) fail(`build failed (${build.signal ?? `exit ${build.status}`}).`);
}
for (const required of [".next/standalone/server.js", ".next/static"]) {
  if (!existsSync(at(required))) fail(`${required} is missing. Run without --skip-build.`);
}

// 2. Stage the runtime files. The standalone server leaves static assets and public/
// for the host to copy beside it.
step("Staging runtime files");
const releaseDir = at("release");
const stage = path.join(releaseDir, NAME);
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
cpSync(at(".next", "standalone"), stage, { recursive: true });
// Turbopack links external packages (.next/node_modules/<name>-<hash>) with symlinks or,
// on Windows, junctions. The package must stand alone, so they become real copies.
materializeLinks(stage);
cpSync(at(".next", "static"), path.join(stage, ".next", "static"), { recursive: true });
cpSync(at("public"), path.join(stage, "public"), { recursive: true });
cpSync(at("drizzle"), path.join(stage, "drizzle"), { recursive: true });
// The build's own data folder (if one was created while building) never ships.
rmSync(path.join(stage, "data"), { recursive: true, force: true });

// Wallpapers and other public files ship as the original files: never resized,
// re-encoded or swapped for thumbnails. Stop if anything changed or went missing.
for (const file of listFiles(at("public"))) {
  const relative = path.relative(at("public"), file);
  const shipped = path.join(stage, "public", relative);
  if (!existsSync(shipped) || !readFileSync(shipped).equals(readFileSync(file))) {
    fail(`public/${relative.split(path.sep).join("/")} isn't byte-identical in the package. Public files must ship unmodified.`);
  }
}

const write = (file, text) => writeFileSync(path.join(stage, file), text.replace(/^\n/, ""));

write("start.mjs", `
// Runs the packaged workspace on this machine. HOST, PORT and DATA_DIR come from the
// environment (pm2 sets them in ecosystem.config.cjs).
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
process.chdir(root);
// 127.0.0.1 keeps the server private to this machine; put a reverse proxy in front of
// it rather than listening on a public address.
process.env.HOSTNAME = process.env.HOST || "127.0.0.1";
process.env.PORT ||= "${PORT}";
process.env.DATA_DIR ||= path.join(root, "data");
process.env.NODE_ENV = "production";
await import("./server.js");
`);

write("ecosystem.config.cjs", `
// pm2 process file. From this folder: pm2 start ecosystem.config.cjs
module.exports = {
  apps: [{
    name: "${NAME}",
    script: "start.mjs",
    cwd: __dirname,
    env: {
      HOST: "127.0.0.1", // 0.0.0.0 only if the server must be reached without a reverse proxy
      PORT: "${PORT}",
    },
    autorestart: true,
    max_restarts: 10,
    min_uptime: "20s",
    restart_delay: 3000,
    kill_timeout: 10000, // time for the server to shut down before pm2 force-kills it
    time: true, // timestamp log lines
  }],
};
`);

write("start.cmd", "@echo off\r\ncd /d \"%~dp0\"\r\nnode start.mjs %*\r\n");
write("start.sh", "#!/bin/sh\ncd \"$(dirname \"$0\")\" || exit 1\nexec node start.mjs \"$@\"\n");

write("README.md", `
# macOS Workspace

A packaged build of the workspace: a desktop in the browser that runs every app in apps/.

## Requirements

- Node.js ${pkg.engines?.node ?? ">=22.13.0"}
- The same operating system and CPU type it was packaged on (${process.platform}-${process.arch}):
  the bundled SQLite driver is a native binary. Nothing else to install.

## Run it

- Windows: double-click \`start.cmd\`, or run it from a terminal
- macOS / Linux: \`./start.sh\`
- Any platform: \`node start.mjs\`

Then open http://127.0.0.1:${PORT}. To change the address, set \`PORT\` and \`HOST\` in the
environment. Stop it with Ctrl+C. Each start creates or updates the database tables.

## Deploy with pm2

\`\`\`sh
npm install -g pm2                # if pm2 isn't installed yet
pm2 start ecosystem.config.cjs    # starts "${NAME}"
pm2 save                          # remembers it for pm2 resurrect / startup
\`\`\`

Day to day: \`pm2 logs ${NAME}\`, \`pm2 restart ${NAME}\`, \`pm2 stop ${NAME}\`.
After editing \`ecosystem.config.cjs\`, run \`pm2 restart ecosystem.config.cjs --update-env\`.

**Access:** the server has no sign-in; everyone who can reach it shares one workspace,
including saved AI keys and the API Lab relay. It listens on 127.0.0.1 by default. To make
it reachable, put a reverse proxy (nginx, Caddy, IIS) in front and restrict access there.
Allow uploads up to 25 MB in the proxy, for example \`client_max_body_size 25m;\` in nginx.

**Updating:** replace everything in this folder except \`data/\`, then restart.

## Your data

The database (\`workspace.db\`) and uploaded images (\`files/\`) live in \`data/\`, or in
\`DATA_DIR\` when set. Back up that folder; delete it to start empty.
`);

// 3. Zip it.
step("Creating zip");
const zipPath = path.join(releaseDir, `${NAME}-${pkg.version}.zip`);
const files = listFiles(stage);
writeFileSync(zipPath, zip(files.map(file => ({
  name: `${NAME}/${path.relative(stage, file).split(path.sep).join("/")}`,
  data: readFileSync(file),
  executable: path.basename(file) === "start.sh",
}))));
const size = statSync(zipPath).size;
console.log(`\n✔ ${path.relative(root, zipPath)}  (${files.length} files, ${(size / 1024 / 1024).toFixed(1)} MB)`);
console.log(`  Unpacked copy: ${path.relative(root, stage)}${path.sep}`);

console.log(`  On this machine, npm run deploy runs it under pm2.`);

function materializeLinks(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) {
      const real = realpathSync(full);
      unlinkSync(full); // removes the link itself, never what it points to
      cpSync(real, full, { recursive: true });
    } else if (entry.isDirectory()) materializeLinks(full);
  }
}

function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap(entry => entry.isDirectory() ? listFiles(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
}

// Minimal ZIP writer: deflate, UTF-8 names, Unix permissions so start.sh stays executable.
function zip(entries) {
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const locals = [], centrals = [];
  let offset = 0;
  for (const { name, data, executable } of entries) {
    const nameBytes = Buffer.from(name, "utf8");
    const compressed = deflateRawSync(data, { level: 9 });
    const stored = compressed.length >= data.length;
    const body = stored ? data : compressed;
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(stored ? 0 : 8, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE((3 << 8) | 20, 4); // made by Unix, so the mode below is honoured
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(stored ? 0 : 8, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(((executable ? 0o100755 : 0o100644) << 16) >>> 0, 38);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBytes, body);
    centrals.push(central, nameBytes);
    offset += local.length + nameBytes.length + body.length;
  }
  const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

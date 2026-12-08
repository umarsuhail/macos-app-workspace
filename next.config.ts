import { watch } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import { generateApps } from "./scripts/generate-apps.mjs";

// Registers every folder in apps/ (writes lib/apps.generated.ts).
generateApps();

// In development, adding or removing an app folder (or its page, layout or icon)
// updates the registry straight away; Turbopack then hot-reloads the desktop.
function watchApps() {
  const flag = globalThis as { __appsWatcher?: boolean };
  if (flag.__appsWatcher) return;
  flag.__appsWatcher = true;
  let timer: NodeJS.Timeout | undefined;
  watch(path.join(process.cwd(), "apps"), { recursive: true }, (_event, file) => {
    if (file && !/^[^\\/]+([\\/](page\.tsx|layout\.tsx|favicon\.ico))?$/.test(file)) return;
    clearTimeout(timer);
    timer = setTimeout(() => { try { generateApps(); } catch (error) { console.error("Couldn't update the app registry:", error); } }, 50);
  });
}

export default function config(phase: string): NextConfig {
  if (phase === PHASE_DEVELOPMENT_SERVER) watchApps();
  return {
    // A self-contained server in .next/standalone, which `npm run package` ships.
    output: "standalone",
    // This folder is the project root, even if a lockfile sits in a parent folder.
    outputFileTracingRoot: process.cwd(),
    turbopack: { root: process.cwd() },
    reactCompiler: true,
    typedRoutes: true,
    poweredByHeader: false,
    // Images are always served as the original files: never resized or re-encoded.
    images: { unoptimized: true },
    // libsql loads a native SQLite binary, so it stays a plain Node dependency.
    serverExternalPackages: ["@libsql/client", "libsql"],
    // Read from disk at runtime, so the standalone build has to carry them.
    outputFileTracingIncludes: { "/**": ["./drizzle/**/*"] },
    async headers() {
      return [{
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        ],
      }];
    },
  };
}

# macOS Workspace

A macOS-style desktop in the browser, built with [Next.js](https://nextjs.org) 16 (App Router, Turbopack, React Compiler) on Node.js. Every folder in `apps/` is an app with its own window, dock icon and standalone page.

## Getting started

```sh
npm install        # also registers the apps (scripts/generate-apps.mjs)
npm run dev        # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with Turbopack hot reload |
| `npm run build` / `npm start` | Production build, then serve it |
| `npm run lint` / `npm run typecheck` | ESLint / route types + TypeScript |
| `npm run db:generate` | Generate a migration in `drizzle/` after changing `db/schema.ts` |
| `npm run package` | Build a self-contained zip in `release/` |
| `npm run deploy` | Build, package and run it on this machine under pm2 |

Requires Node.js `>=22.13.0`.

## Adding an app

Every folder in `apps/` is an app on the desktop. Drop one in and it appears in the dock, launcher and desktop — no registration needed. In development it shows up as soon as the folder has a `page.tsx`.

```
apps/
  my-app/
    page.tsx      # default export renders the app (loaded on first open)
    favicon.ico   # app icon; without one, a coloured letter tile is used
    layout.tsx    # optional: export `metadata = { title, description }` to name the app,
                  # default export wraps the page like a Next.js layout
```

Without a `metadata.title`, the folder name is used (`my-app` → "My App"). Each app also runs standalone at `/apps/<folder>`, prerendered with its own title and icon.

`scripts/generate-apps.mjs` writes the registry (`lib/apps.generated.ts`) and copies each `favicon.ico` unchanged to `public/app-icons/`. Both are generated, so they're ignored by Git. `next.config.ts` runs it on every dev, build and start, and re-runs it in dev when `apps/` changes. An app that needs a server adds route handlers under `app/api/<app>/`.

### Apps with their own look (Tailwind inside one app)

Dotmotion and Native Kit use Tailwind utilities without touching the desktop. Each app's stylesheet generates utilities only for its own folder and wraps them in `@scope (.<root-class>)`, and its theme tokens are `reference`/`inline`, so nothing is written to `:root`. Two things follow from `@scope`: utilities apply to the root element's descendants, not the root itself (style the root in plain CSS), and breakpoints are container queries (`@3xl:` rather than `md:`), so the layout follows the window size, not the browser's.

## Dotmotion

A dot-matrix and particle animation builder in the style of Nothing's widgets. Build from layers (particles, dot text, rings, equalizers, glyphs, grids, shapes) or a template, then export it as a React or React Native component, animated SVG, Lottie JSON, standalone HTML, GIF, video, or an interactive tsParticles component. The scene autosaves in the browser; **Share link** copies a link that opens the scene in the standalone app.

## Native Kit

The explorer for native-kit, a shadcn-style component kit for Next.js and Expo with DaisyUI-style themes and solid, glass or frosted materials. Browse every component with a live preview, usage and full source for both platforms, open the glass templates, and copy the CLI commands. The theme and material pickers restyle only this window. `apps/native-kit/kit` is the web kit (`kit.scoped.css` is its scoped stylesheet) and `apps/native-kit/registry` is the registry the CLI installs from.

## Assistant (ChatGPT, Claude, Grok)

The Assistant keeps every conversation in the database (`ai_conversations`, `ai_messages`) in a provider-neutral form, so you can switch provider or model mid-chat and the next one receives the whole history. Reopening the app resumes the last chat with the provider and model it last used.

Add API keys in the app (**API keys** in the sidebar). They're stored in the database and never returned to the browser. As a fallback the server reads `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` and `XAI_API_KEY` from the environment (for example from `.env.local`).

## Data

Server data lives in one folder: `data/` in the project (or beside the packaged server), or `DATA_DIR` when set.

- `data/workspace.db`: SQLite database (via libsql and Drizzle). `db/schema.ts` defines the tables; the SQL in `drizzle/` is applied automatically when the server starts (`instrumentation.ts`).
- `data/files/`: Media Library uploads, stored as the original files and never resized or re-encoded.

Use `getDb()` from `db/index.ts` in server code. The other apps keep their data in the browser.

The workspace is single-user: it has no sign-in, and every record belongs to one owner (`WORKSPACE_USER`, default `local`). It's meant to run on your machine or behind your own access control.

## Packaging a runnable zip

`npm run package` builds the app and writes `release/macos-workspace-<version>.zip` (with an unpacked copy beside it). It holds the Next.js standalone server with its dependencies, `public/`, the `drizzle/` migrations and start scripts, so the target machine needs only Node.js, with no `npm install`. The bundled SQLite driver is a native binary, so the zip runs on the same OS and CPU type it was built on. Unzip and run `start.cmd`, `./start.sh` or `node start.mjs`; it serves on `http://127.0.0.1:3006` and keeps data in `data/`. `npm run package -- --skip-build` repackages the existing `.next/` build. The zip includes `ecosystem.config.cjs` for pm2; its README covers the setup.

## Deploying on this machine with pm2

`npm run deploy` builds and packages the app, then runs it under pm2 at `http://127.0.0.1:3006`. pm2 comes from this project's devDependencies, so it needs no global install. The running copy lives in `deploy/macos-workspace/`. Each deploy replaces its code but keeps `data/`. The current version keeps serving while the new one builds; the switch takes a few seconds. `npm run deploy -- --skip-build` redeploys the existing build.

Manage it with `npx pm2 logs macos-workspace`, `npx pm2 stop macos-workspace` and `npx pm2 ls`. The port is `PORT` in `scripts/package.mjs`. The app listens on 127.0.0.1 only; to reach it from other machines, put a reverse proxy in front of it and restrict access there. Deploy doesn't run `pm2 save`, because that replaces pm2's saved list of apps. Run `npx pm2 save` yourself if you want pm2 to restore it after pm2 restarts.

## Project layout

- `app/`: the desktop shell (`page.tsx`), standalone app pages (`apps/[id]`) and API route handlers (`api/`)
- `apps/`: the apps
- `packages/`: shared code as npm workspace packages (`packages/<name>`), installed with the root and tested by `npm test`
- `lib/`: app registry, and server helpers under `lib/server/` (data folder, file storage, route plumbing)
- `db/`, `drizzle/`: schema, connection and migrations
- `scripts/`: app registry generator, packaging and deploy
- Styling is plain CSS. Tailwind supplies only its reset (preflight) for the desktop.

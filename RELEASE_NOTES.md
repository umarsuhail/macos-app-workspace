# Release notes

## 2026-12-19 — API Lab: GraphQL, OAuth 2.0, OpenAPI and HAR import, response changes

API Lab now covers the parts of Postman, Insomnia and Hoppscotch it was missing, and shows what changed between two responses, which none of them do out of the box.

- **GraphQL:** a new GraphQL body type with a query field and a variables field. Variables are JSON and can use `{{variables}}`, quoted or not. It is sent as a JSON POST, and picking GraphQL on a GET request switches it to POST. A variables field that isn't valid JSON stops the send with the reason. Postman collections with GraphQL bodies now import as GraphQL requests.
- **OAuth 2.0 client credentials:** a new Auth type with token URL, client ID, client secret and scope, and a choice of sending the client in the token request or as a Basic header.
  - The token is fetched by itself before the first send and kept in memory until shortly before it runs out, then fetched again. Nothing about it is saved to storage.
  - If the server answers 401 to a kept token, API Lab gets a new one and sends once more.
  - The Auth panel says whether a token is in use and until when, shows the token server's error if there was one, and has a button to get a new token now. The token can be opened in the JWT decoder.
  - Collection runs use the same tokens. Postman client credentials auth imports as this type.
- **Import OpenAPI and Swagger (JSON):** an OpenAPI 3 or Swagger 2 file becomes a collection with one request per operation, named by tag and summary. The server becomes `{{baseUrl}}` in a new environment, and path parameters become `{{variables}}`. Required query parameters are on and optional ones are listed but off, with the file's examples or defaults filled in. Header parameters, JSON bodies (from the file's examples, or built from the schema), form and multipart bodies, and the security scheme (bearer, basic, API key, OAuth 2.0) carry over. YAML files aren't read yet; convert them to JSON first.
- **Import HAR files:** a HAR saved from the browser's developer tools becomes a collection of its API calls. Scripts, styles, images, fonts and preflight requests are left out, repeated identical calls are kept once, and headers the browser sets by itself (such as `sec-*`, `Host` and `Content-Length`) are dropped.
- **More code:** Copy as code adds HTTPie, Go and PowerShell to cURL, JavaScript and Python. The Go code compiles as is, multipart uploads included, and the PowerShell code passes Content-Type in `-ContentType` so it also works in Windows PowerShell 5.1.
- **Changes:** after a second send in the same tab, a Changes view compares the response with the previous one: the status, time and size, and the body line by line, with unchanged stretches folded away. JSON is compared pretty-printed, so a change of formatting alone doesn't count. Very large bodies say they are too large to compare instead of slowing the app down.
- Tests for all of the above are in `apps/api-lab/lab.test.ts`.

## 2026-12-19 — Workspace packages

The repo is now an npm workspace, the first step toward giving native-kit and the Dotmotion engine packages of their own. Nothing changes for the desktop or any app.

- `package.json` lists `packages/*` as workspaces. A folder in `packages/` with its own `package.json` is installed by the usual `npm install` and can be imported by its package name from the shell and the apps.
- npm stays the package manager, and `package-lock.json` keeps its format. The only change in it is the workspaces line.
- `npm test` also runs tests in `packages/` and `scripts/`, so tests that ship with a package run with the rest.
- A new test checks the workspace setup: the workspaces in `package.json` and the lockfile, the test command, and that no other package manager's lockfile sneaks in.
- The README's project layout lists `packages/`.

## 2026-12-17 — Tidewell

A new app in the workspace: a concept dashboard for a kelp farm, built with native-kit (borealis theme, glass material) and animated with motion. It opens on the desktop like any other app, and on its own at `/apps/tidewell`, which also fits a phone.

- Seven charts in a grid where the map was:
  - biomass over 12 weeks against last season, as an area chart you can scrub with a finger or the pointer;
  - water quality as a radar of six readings;
  - daily growth as a heatmap of line blocks by day;
  - the top lines ranked by yield;
  - today's tide with a marker that moves to the current time;
  - the species mix as three concentric rings;
  - the monthly harvest plan as bars, with a label over the bar you point at, and a 6 or 12 month view.
- The drawn aerial view of the farm, with its pins and map layers, is commented out for now. Its code stays in `apps/tidewell/scene.tsx`.
- Farm overview: biomass, lines in range, sea temperature and a line-vigour gauge.
- A harvest task with a four-step progress bar. "Log the landing" fills the last step and counts the progress to 100%, and Undo puts it back.
- Crew messages, where a new message slides in at the top a few seconds after the list comes into view.
- Motion:
  - the page fades and scales in;
  - each card rises into place as it scrolls into view;
  - numbers count up and lines draw themselves;
  - the radar grows from its centre, heatmap cells pop in on a diagonal and bars grow on a spring.
  - Motion stops for people who prefer reduced motion.
- On wide windows the side rail opens with labels when you point at it, and a slow aurora moves behind the glass. On phones the cards stack in one column, with the navigation as a pill at the bottom.
- All data is sample data, kept in `apps/tidewell/model.ts`.

## 2026-12-15 — Native Kit 2.0

### Gradient themes
- Eight new themes built around a signature gradient: lagoon, dawn, iris and copper (light); nebula, borealis, ember and obsidian (dark). Every existing theme also gets a gradient, for 16 in total.
- Contrast is checked for every gradient stop: at least 4.5:1 against the text on it and 3:1 against the theme background.
- New utilities that follow the active theme: `bg-gradient`, `bg-gradient-soft`, `bg-mesh`, `text-gradient`, `border-gradient` (works on glass), `glow`, `glow-sm`, `shine`, `gradient-animate`, and the colors `gradient-from`, `gradient-via`, `gradient-to`, `gradient-foreground`.

### Components
- Upgraded:
  - Button: 14 variants, including gradient, glow, shine, soft and gradient-outline; seven sizes; pills.
  - Badge: gradient, shine, soft, glass and gradient-outline styles, plus status dots.
  - Card: elevated, outline, soft, gradient and glow variants, plus interactive cards.
  - Input: filled, underline and glass styles, icons and sizes.
  - Tabs: a sliding indicator in four styles.
  - Avatar: gradient rings, presence dots, square avatars and avatar groups.
- New (30):
  - Overlays and actions: Popover, Tooltip, Dropdown Menu, Select, Sheet, Command Palette (⌘K).
  - Forms: Slider, Radio Group (with selectable cards), Segmented Control, Input OTP.
  - Data and navigation: Accordion, Table, Stat with Sparkline, Timeline, Stepper, Pagination, Breadcrumb, Kbd.
  - Feedback and layout: Progress (bars and rings), Spinner (six styles), Carousel, Bento Grid, Marquee.
  - Text and effects: Gradient Text, Typewriter, Text Reveal, Word Rotate, Number Ticker, Border Beam, Tilt, and backgrounds (grid, dots, gradient mesh, film grain, meteors).
- Popovers, tooltips, menus and selects open in the browser's top layer, so they are never clipped by a window or a scroll area.
- Every component follows the theme and the solid / glass / frosted material.
- Animations stop for people who prefer reduced motion.

### Native Kit app
- The sidebar groups components into eleven categories, including Animation for the Dotmotion-powered components.
- ⌘K opens search over components, guides, templates and themes while the window has focus. Elsewhere the desktop's own launcher still opens.
- Breadcrumbs, a theme menu with gradient swatches, and a Solid / Glass / Frosted switch.
- Component pages have:
  - live examples that flip between preview and copyable code;
  - an API table, the install command and the full source;
  - previous / next links;
  - an "On this page" list on wide windows.
- The Animation components keep their Dotmotion playground.
- New pages:
  - an overview page;
  - an "All components" page with live thumbnails;
  - a Templates page;
  - a Gradients guide;
  - a redesigned Themes page with live previews.

# Release notes

## 2026-12-19 — Assistant: attachments, editing, search inside chats, custom instructions, export

The Assistant now does the everyday things the leading chat apps do, and keeps its own advantage: any of ChatGPT, Claude and Grok can pick up a conversation, attachments included.

- **Attach images and text files:** with the paperclip, by pasting, or by dropping them on the chat. Up to 10 per message.
  - Images: JPEG, PNG, GIF and WebP, the kinds all three providers read. Large images are scaled down in the browser to 1568 pixels on the long side, which is what Claude reads best, and kept under 5 MB. GIFs are sent as they are. The server checks each image by its bytes, so a renamed file can't pass as one.
  - Text and code files (Markdown, CSV, JSON, source code and anything else that reads as text, up to 300,000 characters each) are sent in `<file>` tags before the message.
  - Images are stored with the workspace's other uploads, under `data/files/assistant/`, and shown as thumbnails in the chat. Text files can be downloaded from their chip.
  - A message can be only attachments, with no text. A chat that starts with only attachments is named after the files.
  - Switching providers sends the earlier attachments to the new one in its own format. The 20 most recent images are sent again with each message; older ones are named in their place, to keep requests a sensible size.
  - Deleting a chat deletes its image files.
- **Edit and resend:** the pencil on one of your messages opens it for editing. Sending replaces it and the replies after it, and gets a new reply from the provider now chosen. Its attachments stay.
- **Search inside chats:** the search box finds words in any message, not only in titles, and shows the matching words under each chat's name.
- **Custom instructions:** set once in Settings, they go to every provider with each message. They are kept in this browser.
- **Copy a reply** with the button beside it, and **export a chat** as a Markdown file from the toolbar.
- The database gains an `ai_attachments` table, created by the new migration `drizzle/0002_assistant_attachments.sql` when the server starts.
- Tests in `apps/assistant/payload.test.ts` and `apps/assistant/routes.test.ts`. The route tests run the real API routes against a fresh database in a temporary folder, with the providers replaced by a stub.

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

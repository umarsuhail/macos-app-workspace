# Release notes

## 2026-12-19 — Media: favorites, tags, sorting, zoom and ZIP downloads

The Media Library picks up what people use every day in Apple Photos, Google Photos and Eagle.

- **Favorites:** a heart on each thumbnail and in the viewer (or press F there). The toolbar heart shows how many favorites the project has and filters to them. Several selected images can be favorited at once.
- **Tags:** add tags in the viewer, or to every selected image at once from the toolbar; type several separated by commas. The project's tags appear as chips above the grid with their counts, and a chip filters to that tag. Search now matches tags as well as names.
- **Sorting:** newest, oldest, name, largest or smallest file. The choice is remembered.
- **Thumbnail size:** a slider makes the grid denser or larger, and it's remembered too.
- **Pixel size:** each upload records its width and height from the file's header, without decoding it (JPEG, including photos turned by their EXIF orientation, PNG, GIF, WebP and AVIF). Thumbnails and the viewer show it, with megapixels.
- **No duplicates:** uploading a file that's already in the project skips it and says so, instead of storing a second copy. Files are compared by their SHA-256.
- **ZIP downloads:** the selected images (up to 300 at a time) or a whole project download as one ZIP of the original files. The archive is written as a stream, one file at a time, so a big project doesn't fill the server's memory.
- **Selecting:** shift-click selects a range; once something is selected, clicking a thumbnail adds it instead of opening it. Cmd or Ctrl+A selects everything shown, Esc clears the selection, and Delete asks to delete it.
- **Viewer:** zoom with the scroll wheel, double-click, the buttons or + and −, and drag to move around a zoomed image; 0 fits it again. A slideshow (Space) moves on every 4 seconds and stops at the end.
- The database gets five new columns on `images` (width, height, favorite, tags, hash) in migration `0002_media_details`. Images uploaded before it have no pixel size or hash until they're uploaded again.
- 12 new tests cover reading image sizes, tag cleaning, the ZIP writer (checked by Python's zipfile), the upload, favorite, tag, sort and archive routes against a temporary database, and the gallery helpers.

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

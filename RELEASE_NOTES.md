# Release notes

## 2026-12-19 — Family Tree: life details, relationship finder, GEDCOM, opening files, arranging rows

Family Tree now does what Ancestry, MyHeritage and Gramps users expect, and reads and writes their file format.

- **Life details:** each person can have a gender and a birth and death date and place. Dates are kept as written, so "12 Mar 1932", "about 1900" or GEDCOM's "ABT 1900" all work. Cards show the lifespan ("1932–2008", "b. 1990") beside the family, and the person file lists the details. Gender is optional and only chooses words like aunt or uncle. The SVG and PNG exports show the lifespan on each card.
- **How are they related?:** pick any two people, from the toolbar or from a person's file, and see the relationship in words, such as "first cousin once removed", "great-uncle", "half-sister", "father-in-law", "sister-in-law", "stepson" or "aunt by marriage". It shows the shared ancestors and the line of people between the two, and each name in that line opens that person. It works from parent, partner and sibling connections.
- **GEDCOM import and export:** open a `.ged` file from another family tree app, or export the map as GEDCOM 5.5.1. People keep their names, family names, gender, birth and death dates and places and notes, and families become parent and partner connections. Families are grouped by surname, and rows are arranged from the parent links. Portraits, sibling connections without shared parents and custom connections aren't part of GEDCOM, so they aren't exported. Two parents who aren't partners on the map are marked so the app reads them back the same way.
- **Open a file:** open a JSON export from this app or a GEDCOM file. It replaces the map on screen, and Undo brings back the map you had.
- **Arrange rows:** sets each person's row from the parent links, so children sit below their parents and partners beside each other. It can be undone.
- **Redo**, and undo and redo from the keyboard with Ctrl+Z / ⌘Z and Ctrl+Shift+Z / ⌘⇧Z. Undo now keeps the last 50 changes, up from 20.
- Tests in `apps/family-tree/family.test.ts`.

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

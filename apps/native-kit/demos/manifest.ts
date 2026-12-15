/**
 * Docs content for each component: the demos in order (each is ./<component>/<id>.tsx,
 * shown live with its own source as the code), and the main props.
 */
export type Canvas = "grid" | "aurora" | "mesh" | "plain";
export type DemoMeta = { id: string; title: string; description?: string; canvas?: Canvas };
export type Prop = [name: string, type: string, defaultValue: string, description: string];
export type ComponentDocs = { demos: DemoMeta[]; api?: { name: string; props: Prop[] }[] };

const V = (s: string) => s.split(" ").map((x) => `"${x}"`).join(" | ");

export const docs: Record<string, ComponentDocs> = {
  button: {
    demos: [
      { id: "variants", title: "Variants", description: "Classic styles for everyday actions." },
      { id: "gradient", title: "Gradient, glow & shine", description: "Signature styles that follow the theme gradient.", canvas: "mesh" },
      { id: "sizes", title: "Sizes", description: "Seven sizes, three of them square for icons." },
      { id: "states", title: "Icons, loading & disabled" },
    ],
    api: [
      {
        name: "Button",
        props: [
          ["variant", V("default secondary accent outline soft ghost glass gradient glow shine gradient-outline destructive success link"), '"default"', "Visual style."],
          ["size", V("xs sm default lg xl icon icon-sm icon-lg"), '"default"', "Height and padding."],
          ["pill", "boolean", "false", "Fully rounded ends."],
          ["loading", "boolean", "false", "Shows a spinner, disables the button and sets aria-busy."],
        ],
      },
      { name: "buttonVariants()", props: [["{ variant, size, pill, className }", "object", "—", "The classes alone, to style a Next.js <Link>."]] },
    ],
  },
  "dropdown-menu": {
    demos: [{ id: "basic", title: "Account menu", description: "Icons, shortcuts, a checkbox item and a destructive action. Try the arrow keys and typing a letter." }],
    api: [
      { name: "DropdownMenuContent", props: [["side / align", "Side / Align", '"bottom" / "start"', "Where the menu opens; it flips to stay on screen."]] },
      {
        name: "DropdownMenuItem",
        props: [
          ["icon", "ReactNode", "—", "Shown before the label."],
          ["shortcut", "string", "—", "Shown on the right, e.g. ⌘K."],
          ["variant", V("default destructive"), '"default"', "Destructive items are red."],
          ["onSelect", "() => void", "—", "Called on click or Enter; the menu then closes."],
          ["keepOpen", "boolean", "false", "Keep the menu open after picking."],
        ],
      },
      { name: "DropdownMenuCheckboxItem", props: [["checked / onCheckedChange", "boolean / (checked) => void", "—", "A toggle that keeps the menu open."]] },
    ],
  },
  command: {
    demos: [
      { id: "palette", title: "⌘K palette", description: "Press ⌘K (or Ctrl+K), type to filter, arrows to move, Enter to pick." },
      { id: "inline", title: "Inline", description: "The same list embedded in a page." },
    ],
    api: [
      {
        name: "Command / CommandDialog",
        props: [
          ["groups", "{ heading, items: CommandItem[] }[]", "—", "Items have id, label, icon, shortcut, keywords, description, onSelect."],
          ["placeholder", "string", '"Type a command or search…"', "Search field placeholder."],
          ["emptyText", "ReactNode", '"No results."', "Shown when nothing matches."],
          ["onSelect", "(item) => void", "—", "Called after the item's own onSelect. The dialog closes itself."],
          ["open / onOpenChange", "boolean / (open) => void", "—", "CommandDialog only."],
        ],
      },
      { name: "useCommandShortcut", props: [["(onOpen, key?)", "() => void, string", 'key "k"', "Calls onOpen on ⌘K / Ctrl+K."]] },
    ],
  },
  dock: {
    demos: [{ id: "basic", title: "Magnifying dock", description: "Move the pointer along the dock: icons grow, and open apps show a dot.", canvas: "aurora" }],
    api: [
      {
        name: "Dock",
        props: [
          ["material", '"solid" | "glass" | "frosted"', "app material", "Dock surface."],
          ["iconSize", "number", "48", "Resting icon size in px."],
          ["still", "boolean", "false", "Turn the magnification off."],
        ],
      },
      { name: "DockItem", props: [["label", "string", "—", "Tooltip and accessible name."], ["active", "boolean", "false", "Shows the running-app dot."], ["bounce", "number", "—", "Change it to make the icon hop."]] },
    ],
  },
  input: {
    demos: [
      { id: "variants", title: "Variants", description: "Default, filled, underline, glass and an error." },
      { id: "icons", title: "With icons", description: "Icons, text or small buttons inside the field." },
    ],
    api: [
      {
        name: "Input",
        props: [
          ["variant", V("default filled underline glass"), '"default"', "Field style."],
          ["size", V("sm default lg"), '"default"', "Height."],
          ["startIcon / endIcon", "ReactNode", "—", "Shown inside the field."],
          ["error", "boolean", "false", "Red border and aria-invalid."],
          ["containerClassName", "string", "—", "Classes for the wrapper when there are icons."],
        ],
      },
    ],
  },
  textarea: { demos: [{ id: "basic", title: "Textarea" }] },
  label: { demos: [{ id: "basic", title: "Label" }] },
  checkbox: { demos: [{ id: "basic", title: "Checkbox" }] },
  switch: { demos: [{ id: "basic", title: "Switch" }] },
  select: {
    demos: [
      { id: "basic", title: "Icons & descriptions", description: "Arrow keys open it, typing a letter jumps, Enter picks." },
      { id: "variants", title: "Variants" },
    ],
    api: [
      {
        name: "Select",
        props: [
          ["options", "{ value, label, description?, icon?, disabled? }[]", "—", "The choices."],
          ["value / defaultValue / onValueChange", "string", "—", "Controlled or not."],
          ["placeholder", "string", '"Select…"', "Shown when nothing is picked."],
          ["variant", V("default filled glass ghost"), '"default"', "Trigger style."],
          ["name", "string", "—", "Submits the value with a form."],
        ],
      },
    ],
  },
  slider: {
    demos: [{ id: "basic", title: "Slider", description: "A restyled native range input: keyboard and touch work as usual." }],
    api: [
      {
        name: "Slider",
        props: [
          ["value / defaultValue / onValueChange", "number", "min", "Controlled or not."],
          ["min / max / step", "number", "0 / 100 / 1", "Range."],
          ["variant", V("default gradient"), '"default"', "Fill style."],
          ["showValue", "boolean | (v) => ReactNode", "false", "Show (and format) the value."],
        ],
      },
    ],
  },
  "radio-group": {
    demos: [
      { id: "basic", title: "Radios" },
      { id: "cards", title: "Selectable cards", description: "variant=\"gradient\" — the chosen card gets a gradient border and glow." },
    ],
    api: [
      { name: "RadioGroup", props: [["variant", V("default cards gradient"), '"default"', "Radios or cards."], ["value / defaultValue / onValueChange", "string", "—", "Controlled or not."], ["orientation", V("vertical horizontal"), '"vertical"', "Layout."]] },
      { name: "RadioGroupItem", props: [["label / description", "ReactNode", "—", "Text."], ["icon / aside", "ReactNode", "—", "Cards only: an icon, and something on the right (a price)."]] },
    ],
  },
  "segmented-control": {
    demos: [{ id: "variants", title: "Variants", description: "The highlight slides between options. Arrow keys move." }],
    api: [
      {
        name: "SegmentedControl",
        props: [
          ["options", "{ value, label?, icon?, aria-label? }[]", "—", "Segments."],
          ["variant", V("default gradient glass outline"), '"default"', "Track and highlight style."],
          ["size", V("sm default lg"), '"default"', "Height."],
          ["fullWidth", "boolean", "false", "Share the container's width equally."],
        ],
      },
    ],
  },
  "input-otp": {
    demos: [{ id: "variants", title: "Variants", description: "Type, paste or let the phone autofill the code." }],
    api: [
      {
        name: "InputOTP",
        props: [
          ["length", "number", "6", "Number of boxes."],
          ["groupSize", "number", "—", "Gap after every n boxes."],
          ["variant", V("default gradient underline"), '"default"', "Box style."],
          ["onComplete", "(code) => void", "—", "Called when every box is filled."],
          ["pattern", V("digits alphanumeric"), '"digits"', "Allowed characters."],
        ],
      },
    ],
  },
  card: {
    demos: [
      { id: "variants", title: "Variants", description: "Six surfaces; all follow the material too.", canvas: "aurora" },
      { id: "interactive", title: "Interactive", description: "Cards that lift on hover, for links and buttons." },
    ],
    api: [
      {
        name: "Card",
        props: [
          ["variant", V("default elevated outline soft gradient glow"), '"default"', "Surface style."],
          ["material", V("solid glass frosted"), "app material", "Override the material for this card."],
          ["interactive", "boolean", "false", "Lift on hover."],
        ],
      },
    ],
  },
  badge: {
    demos: [{ id: "variants", title: "Variants", description: "Thirteen styles, status dots and three sizes." }],
    api: [
      {
        name: "Badge",
        props: [
          ["variant", V("default secondary accent outline soft gradient shine gradient-outline glass destructive success warning info"), '"default"', "Style."],
          ["dot", 'boolean | "pulse"', "false", "A status dot in the text color."],
          ["size", V("sm default lg"), '"default"', "Size."],
        ],
      },
    ],
  },
  avatar: {
    demos: [
      { id: "rings", title: "Rings & status" },
      { id: "group", title: "Group" },
    ],
    api: [
      {
        name: "Avatar",
        props: [
          ["src / fallback", "string", "—", "Picture, or a name for initials."],
          ["size", "number", "40", "Diameter in px."],
          ["ring", V("gradient primary"), "—", "A ring around the picture."],
          ["status", V("online away busy offline"), "—", "Presence dot."],
          ["shape", V("circle square"), '"circle"', "Shape."],
        ],
      },
      { name: "AvatarGroup", props: [["max", "number", "4", "Show this many, then +N."], ["size", "number", "40", "Size of the +N bubble."]] },
    ],
  },
  table: {
    demos: [{ id: "basic", title: "Invoices", description: "variant=\"glass\". Also default, striped and bordered, and a compact density.", canvas: "aurora" }],
    api: [{ name: "Table", props: [["variant", V("default striped bordered glass"), '"default"', "Container style."], ["density", V("default compact"), '"default"', "Row height."]] }],
  },
  stat: {
    demos: [{ id: "grid", title: "KPI cards", description: "With NumberTicker values and sparklines." }],
    api: [
      {
        name: "Stat",
        props: [
          ["label / value", "ReactNode", "—", "What and how much."],
          ["delta", "number", "—", "Change in %, green or red."],
          ["data", "number[]", "—", "Sparkline values."],
          ["variant", V("default soft gradient glass"), '"default"', "Card style."],
        ],
      },
      { name: "Sparkline", props: [["data", "number[]", "—", "Values."], ["tone", V("gradient primary current"), '"gradient"', "Line color."], ["fill", "boolean", "true", "Shade under the line."]] },
    ],
  },
  timeline: {
    demos: [{ id: "variants", title: "Gradient and cards" }],
    api: [{ name: "Timeline", props: [["items", "{ title, description?, time?, icon?, tone? }[]", "—", "Events, newest first or last."], ["variant", V("default gradient cards"), '"default"', "Style."]] }],
  },
  accordion: {
    demos: [{ id: "variants", title: "Divided and gradient", description: "Heights animate smoothly with no measuring." }],
    api: [
      {
        name: "Accordion",
        props: [
          ["type", V("single multiple"), '"single"', "One open section, or several."],
          ["collapsible", "boolean", "true", "Allow closing the open section."],
          ["variant", V("default separated ghost gradient"), '"default"', "Style."],
          ["defaultValue / value / onValueChange", "string | string[]", "—", "Open sections."],
        ],
      },
    ],
  },
  kbd: { demos: [{ id: "basic", title: "Keys" }], api: [{ name: "Kbd", props: [["variant", V("default outline glass ghost"), '"default"', "Keycap style."], ["size", V("sm default"), '"default"', "Size."]] }] },
  alert: { demos: [{ id: "basic", title: "Alert" }] },
  toast: { demos: [{ id: "basic", title: "Toast" }] },
  progress: {
    demos: [
      { id: "bars", title: "Bars", description: "Default, gradient, glow, striped and indeterminate." },
      { id: "rings", title: "Rings" },
    ],
    api: [
      { name: "Progress", props: [["value", "number | null", "—", "Leave out for indeterminate."], ["variant", V("default gradient glow striped"), '"default"', "Fill."], ["size", V("sm default lg"), '"default"', "Thickness."]] },
      { name: "ProgressRing", props: [["value", "number", "—", "0–max."], ["size / thickness", "number", "72 / 7", "In px."], ["variant", V("gradient default"), '"gradient"', "Stroke."], ["children", "ReactNode", "percentage", "Center content."]] },
    ],
  },
  spinner: { demos: [{ id: "all", title: "Six spinners" }], api: [{ name: "Spinner", props: [["variant", V("ring gradient dots bars pulse orbit"), '"ring"', "Style."], ["size", '"sm" | "default" | "lg" | number', '"default"', "Size."], ["label", "string", '"Loading"', "For screen readers."]] }] },
  skeleton: { demos: [{ id: "basic", title: "Skeleton" }] },
  dialog: { demos: [{ id: "basic", title: "Confirmation" }] },
  sheet: {
    demos: [{ id: "sides", title: "From any edge" }],
    api: [{ name: "Sheet", props: [["side", V("right left bottom top"), '"right"', "Which edge it slides from."], ["title / description / footer", "ReactNode", "—", "Header and footer."], ["open / onOpenChange", "boolean / (open) => void", "—", "Controlled."]] }],
  },
  popover: {
    demos: [{ id: "basic", title: "Form in a popover", description: "Opens in the top layer: never clipped. Esc and outside clicks close it." }],
    api: [
      {
        name: "PopoverContent",
        props: [
          ["side", V("top bottom left right"), '"bottom"', "Flips when there's no room."],
          ["align", V("start center end"), '"center"', "Alignment along the trigger."],
          ["matchWidth", "boolean", "false", "At least as wide as the trigger."],
          ["material", V("solid glass frosted"), "app material", "Panel surface."],
        ],
      },
      { name: "usePopover()", props: [["{ open, close, show }", "object", "—", "Inside a popover."]] },
    ],
  },
  tooltip: {
    demos: [{ id: "variants", title: "Inverted, glass and gradient", description: "Hover or tab to the buttons." }],
    api: [{ name: "Tooltip", props: [["content", "ReactNode", "—", "The label."], ["side / align", "Side / Align", '"top" / "center"', "Placement."], ["variant", V("default glass gradient"), '"default"', "Style."], ["delay", "number", "250", "Hover delay in ms."]] }],
  },
  tabs: {
    demos: [{ id: "variants", title: "Four styles", description: "The indicator slides between tabs." }],
    api: [{ name: "Tabs", props: [["variant", V("default underline pills gradient"), '"default"', "Style."], ["value / defaultValue / onValueChange", "string", "—", "Active tab."]] }],
  },
  stepper: {
    demos: [
      { id: "basic", title: "Onboarding", description: "Click a finished step to go back." },
      { id: "vertical", title: "Vertical" },
    ],
    api: [{ name: "Stepper", props: [["steps", "{ title, description?, icon? }[]", "—", "The steps."], ["current", "number", "—", "Current step, 0-based."], ["orientation", V("horizontal vertical"), '"horizontal"', "Layout."], ["variant", V("default gradient"), '"default"', "Style."], ["onStepClick", "(index) => void", "—", "Makes finished steps clickable."]] }],
  },
  pagination: {
    demos: [{ id: "basic", title: "Pagination" }],
    api: [{ name: "Pagination", props: [["page / totalPages / onPageChange", "number", "—", "Pages start at 1."], ["siblings", "number", "1", "Pages around the current one."], ["variant", V("default gradient outline soft"), '"default"', "Current page style."]] }],
  },
  breadcrumb: {
    demos: [{ id: "basic", title: "Breadcrumb" }],
    api: [{ name: "Breadcrumb", props: [["items", "{ label, href?, icon? }[]", "—", "The trail."], ["separator", V("chevron slash dot"), '"chevron"', "Between items."], ["maxItems", "number", "—", "Collapse the middle."], ["linkAs", "ElementType", '"a"', "Pass Next.js Link."]] }],
  },
  text: { demos: [{ id: "basic", title: "Typography" }] },
  "gradient-text": {
    demos: [{ id: "animations", title: "Still, pan and shine", canvas: "plain" }],
    api: [{ name: "GradientText", props: [["as", V("span h1 h2 h3 h4 p div strong"), '"span"', "Element."], ["animate", V("none pan shine"), '"none"', "Motion."]] }],
  },
  "animated-text": {
    demos: [{ id: "all", title: "Typewriter, reveal and rotate", canvas: "plain" }],
    api: [
      { name: "Typewriter", props: [["words", "string[]", "—", "Typed in turn."], ["typeSpeed / deleteSpeed / pause", "number", "70 / 35 / 1600", "In ms."]] },
      { name: "TextReveal", props: [["text", "string", "—", "Words rise in when on screen."], ["stagger", "number", "0.06", "Seconds between words."], ["wordClassName", "(word, i) => string", "—", "Style single words."]] },
      { name: "WordRotate", props: [["words", "string[]", "—", "Shown in turn."], ["interval", "number", "2400", "ms per word."]] },
    ],
  },
  "number-ticker": {
    demos: [{ id: "basic", title: "Count up on view", canvas: "plain" }],
    api: [{ name: "NumberTicker", props: [["value", "number", "—", "Target."], ["decimals", "number", "0", "Fraction digits."], ["format", "Intl.NumberFormatOptions", "—", "Currency, percent, compact…"], ["prefix / suffix", "string", "—", "Around the number."], ["duration", "number", "1.6", "Seconds."]] }],
  },
  separator: { demos: [{ id: "basic", title: "Separator" }] },
  bento: {
    demos: [{ id: "grid", title: "Feature grid", description: "Hover a card: the background zooms and the button appears.", canvas: "plain" }],
    api: [{ name: "BentoCard", props: [["title / description / icon", "ReactNode", "—", "Content."], ["background", "ReactNode", "—", "Pattern, mesh or image behind."], ["cta", "ReactNode", "—", "Revealed on hover."], ["variant", V("default gradient glow soft"), '"default"', "Surface."]] }],
  },
  marquee: {
    demos: [{ id: "logos", title: "Logos and quotes", description: "Hover the logos to pause.", canvas: "plain" }],
    api: [{ name: "Marquee", props: [["duration", "number", "30", "Seconds per loop."], ["gap", "string", '"1rem"', "Space between items."], ["reverse / vertical / pauseOnHover", "boolean", "false", "Behaviour."], ["fade", "boolean", "true", "Fade the edges."]] }],
  },
  carousel: {
    demos: [{ id: "basic", title: "Highlights", description: "Swipe, scroll or use the arrows and dots." }],
    api: [{ name: "Carousel", props: [["slideClassName", "string", '"basis-full"', "Slide width."], ["showArrows / showDots", "boolean", "true", "Controls."], ["autoplay", "number", "—", "ms between slides; pauses on hover."]] }],
  },
  aurora: { demos: [{ id: "basic", title: "Aurora", canvas: "plain" }] },
  backgrounds: {
    demos: [{ id: "patterns", title: "Patterns", canvas: "plain" }],
    api: [{ name: "GridPattern / DotPattern", props: [["size", "number", "40 / 20", "Cell size in px."], ["fade", V("radial top bottom none"), '"radial"', "Where it fades."]] }, { name: "Meteors", props: [["count", "number", "14", "How many."]] }, { name: "Noise", props: [["opacity", "number", "0.07", "Grain strength."]] }],
  },
  spotlight: { demos: [{ id: "basic", title: "Spotlight", canvas: "aurora" }] },
  "border-beam": {
    demos: [{ id: "card", title: "Two beams on a card", canvas: "plain" }],
    api: [{ name: "BorderBeam", props: [["duration", "number", "6", "Seconds per lap."], ["width", "number", "1.5", "Border width in px."], ["length", "number", "0.25", "Share of the border lit."], ["delay", "number", "0", "Offset in seconds."], ["reverse", "boolean", "false", "Counter-clockwise."]] }],
  },
  tilt: {
    demos: [{ id: "card", title: "Tilting card", description: "Move the pointer over the card." }],
    api: [{ name: "Tilt", props: [["max", "number", "10", "Max lean in degrees."], ["scale", "number", "1.02", "Grow on hover."], ["glare", "boolean", "true", "Light that follows the pointer."]] }],
  },
  "theme-picker": { demos: [{ id: "basic", title: "Theme and material pickers" }] },
};

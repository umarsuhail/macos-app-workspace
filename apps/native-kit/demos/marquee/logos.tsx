import { Marquee } from "../../kit/marquee";

const logos = ["Vercel", "Linear", "Raycast", "Arc", "Figma", "Notion", "Stripe", "Supabase"];
const quotes = [
  { name: "Sara", text: "Shipped our redesign in a week." },
  { name: "Omar", text: "The gradient themes are gorgeous." },
  { name: "Lina", text: "Glass on Android just works." },
  { name: "Mia", text: "⌘K made our app feel pro." },
];

export default function MarqueeDemo() {
  return (
    <div className="grid w-full gap-6">
      <Marquee pauseOnHover duration={25}>
        {logos.map((l) => (
          <span key={l} className="px-4 text-xl font-semibold tracking-tight text-muted-foreground">
            {l}
          </span>
        ))}
      </Marquee>
      <Marquee reverse duration={35} gap="0.75rem">
        {quotes.map((q) => (
          <figure key={q.name} className="surface w-64 rounded-xl border p-4">
            <blockquote className="text-sm">&ldquo;{q.text}&rdquo;</blockquote>
            <figcaption className="mt-2 text-xs text-muted-foreground">— {q.name}</figcaption>
          </figure>
        ))}
      </Marquee>
    </div>
  );
}

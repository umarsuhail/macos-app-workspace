"use client";
/**
 * Playground for the animation components. They run Dotmotion's engine, and
 * "Open in Dotmotion" hands the current setup to the editor to keep tuning.
 */
import { ExternalLink, RotateCcw } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { findGoogleFont, FONT_CATEGORIES, fontValue, GOOGLE_FONTS } from "../../dotmotion/lib/fonts";
import { openInDotmotion, sceneFromPreset } from "../../dotmotion/lib/link";
import { Badge } from "../kit/badge";
import { Button } from "../kit/button";
import { confettiVariants } from "../kit/confetti";
import { DotMotion, dotMotionPresets } from "../kit/dot-motion";
import { fireVariants } from "../kit/fire";
import { Input } from "../kit/input";
import { Label } from "../kit/label";
import { particleTextEffects } from "../kit/particle-text";
import { petalsVariants } from "../kit/petals";
import { snowfallVariants } from "../kit/snowfall";
import { sparklesVariants } from "../kit/sparkles";
import { starfieldVariants } from "../kit/starfield";
import { Switch } from "../kit/switch";
import { useTheme } from "../kit/theme";
import { themes } from "../kit/themes";
import { CodeBlock } from "./code";

type Kind = { component: string; prop: "variant" | "effect" | "preset"; options: Record<string, string> };

const KINDS: Record<string, Kind> = {
  "dot-motion": { component: "DotMotion", prop: "preset", options: Object.fromEntries(dotMotionPresets.map((p) => [p.id, p.id])) },
  "particle-text": { component: "ParticleText", prop: "effect", options: particleTextEffects },
  confetti: { component: "Confetti", prop: "variant", options: confettiVariants },
  sparkles: { component: "Sparkles", prop: "variant", options: sparklesVariants },
  fire: { component: "Fire", prop: "variant", options: fireVariants },
  snowfall: { component: "Snowfall", prop: "variant", options: snowfallVariants },
  starfield: { component: "Starfield", prop: "variant", options: starfieldVariants },
  petals: { component: "Petals", prop: "variant", options: petalsVariants },
};

const titleOf = (presetId: string) => dotMotionPresets.find((p) => p.id === presetId)?.title ?? presetId;

export function MotionPlayground({ name }: { name: string }) {
  const kind = KINDS[name];
  const keys = Object.keys(kind?.options ?? {});
  const [choice, setChoice] = useState(name === "dot-motion" ? "confetti-burst" : keys[0]);
  const presetId = kind?.options[choice] ?? choice;
  const info = dotMotionPresets.find((p) => p.id === presetId);
  const isText = info?.text !== undefined;

  const [text, setText] = useState(name === "particle-text" ? "Hello" : "");
  const [font, setFont] = useState("");
  const [weight, setWeight] = useState(800);
  const [themed, setThemed] = useState(false);
  const [replay, setReplay] = useState(0);
  const { theme } = useTheme();
  const colors = useMemo(() => {
    if (!themed) return undefined;
    const t = themes[theme];
    return [...t.aurora, t.colors.primary];
  }, [themed, theme]);

  const ids = { text: useId(), font: useId(), weight: useId(), preset: useId(), colors: useId() };
  if (!kind) return null;

  const shownText = isText ? text || info?.text || "" : undefined;
  const props = {
    ...(isText ? { text: shownText, ...(font ? { font, weight } : null) } : null),
    ...(colors ? { colors } : null),
  };
  const code = snippet(kind, choice, props);

  return (
    <div className="grid gap-4">
      <div className="relative grid place-items-center overflow-hidden rounded-xl border border-border bg-black p-4">
        <div className="w-full max-w-[380px]">
          <DotMotion key={`${presetId}-${replay}`} preset={presetId} {...props} />
        </div>
        <Badge variant="outline" className="absolute left-3 top-3 border-white/15 bg-black/40 text-white/80">
          {titleOf(presetId)}
        </Badge>
      </div>

      <div className="grid gap-4 rounded-xl border border-border surface p-4 @2xl:grid-cols-2">
        <div className="grid gap-2 @2xl:col-span-2">
          <Label id={ids.preset}>{kind.prop === "preset" ? "Preset" : kind.prop === "effect" ? "Effect" : "Variant"}</Label>
          {kind.prop === "preset" ? (
            <select
              aria-labelledby={ids.preset}
              value={choice}
              onChange={(e) => setChoice(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            >
              {groupPresets().map(([category, list]) => (
                <optgroup key={category} label={category}>
                  {list.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          ) : (
            <div role="radiogroup" aria-labelledby={ids.preset} className="flex flex-wrap gap-1.5">
              {keys.map((k) => (
                <Button key={k} size="sm" role="radio" aria-checked={choice === k} variant={choice === k ? "default" : "outline"} onClick={() => setChoice(k)}>
                  {k}
                </Button>
              ))}
            </div>
          )}
        </div>

        {isText ? (
          <>
            <div className="grid gap-2">
              <Label htmlFor={ids.text}>Text</Label>
              <Input id={ids.text} value={text} placeholder={info?.text} onChange={(e) => setText(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor={ids.font}>Font · {GOOGLE_FONTS.length} Google Fonts</Label>
              <select id={ids.font} value={font} onChange={(e) => setFont(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
                <option value="">As designed</option>
                {FONT_CATEGORIES.filter((c) => c.value !== "all").map((c) => (
                  <optgroup key={c.value} label={c.label}>
                    {GOOGLE_FONTS.filter((f) => f.category === c.value).map((f) => (
                      <option key={f.family} value={f.family}>
                        {f.family}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            {font ? (
              <div className="grid gap-2">
                <Label htmlFor={ids.weight}>Weight · {weight}</Label>
                <input id={ids.weight} type="range" min={100} max={900} step={100} value={weight} onChange={(e) => setWeight(Number(e.target.value))} className="accent-primary" />
              </div>
            ) : null}
          </>
        ) : null}

        <div className="flex items-center gap-3">
          <Switch id={ids.colors} checked={themed} onCheckedChange={setThemed} aria-labelledby={`${ids.colors}-label`} />
          <Label id={`${ids.colors}-label`} htmlFor={ids.colors}>
            Theme colours
          </Label>
        </div>

        <div className="flex flex-wrap items-center gap-2 @2xl:col-span-2">
          <Button variant="outline" size="sm" onClick={() => setReplay((n) => n + 1)}>
            <RotateCcw /> Replay
          </Button>
          <Button
            size="sm"
            onClick={() => {
              const scene = sceneFromPreset(presetId, { text: shownText, font: font ? fontStack(font) : undefined, weight: font ? weight : undefined, colors });
              if (scene) openInDotmotion(scene);
            }}
          >
            <ExternalLink /> Open in Dotmotion
          </Button>
          <span className="text-xs text-muted-foreground">Tune it frame by frame, then export it as its own component.</span>
        </div>
      </div>

      <CodeBlock title="page.tsx" code={code} />
    </div>
  );
}

function groupPresets() {
  const groups = new Map<string, typeof dotMotionPresets>();
  for (const p of dotMotionPresets) groups.set(p.category, [...(groups.get(p.category) ?? []), p]);
  return [...groups.entries()].map(([c, list]) => [c[0].toUpperCase() + c.slice(1), list] as const);
}

function fontStack(family: string) {
  const f = findGoogleFont(family);
  return f ? fontValue(f) : family;
}

function snippet(kind: Kind, choice: string, p: { text?: string; font?: string; weight?: number; colors?: string[] }) {
  const file = kind.component === "DotMotion" ? "dot-motion" : kind.component.replace(/[A-Z]/g, (c, i) => (i ? "-" : "") + c.toLowerCase());
  const attrs: string[] = [];
  const isDefault = kind.prop !== "preset" && Object.keys(kind.options)[0] === choice;
  if (kind.prop === "preset" || !isDefault) attrs.push(`${kind.prop}="${choice}"`);
  if (p.text !== undefined) attrs.unshift(`text=${p.text.includes("\n") ? `{${JSON.stringify(p.text)}}` : JSON.stringify(p.text)}`);
  if (p.font) attrs.push(`font="${p.font}"`);
  if (p.font && p.weight !== undefined && p.weight !== 400) attrs.push(`weight={${p.weight}}`);
  if (p.colors) attrs.push(`colors={${JSON.stringify(p.colors)}}`);
  return `import { ${kind.component} } from "@/components/ui/${file}";

<${kind.component}${attrs.length ? " " + attrs.join(" ") : ""} />`;
}

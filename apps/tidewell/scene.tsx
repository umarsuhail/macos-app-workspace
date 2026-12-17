"use client";
// The aerial view of the farm, drawn in SCENE coordinates and cropped like a cover image.
// Pins are HTML laid over it with slicePoint, so they stay readable at any size.
import { useEffect, useRef, useState } from "react";
import { PINS, SCENE, slicePoint, type Layer, type Pin } from "./model";

// Two blocks of ten long lines, tilted a little, as a farm is laid out along the current.
const LINES = Array.from({ length: 20 }, (_, i) => {
  const block = i < 10 ? 0 : 1;
  const row = i % 10;
  return { i, x1: block ? 860 : 250, x2: block ? 1420 : 800, y: 230 + row * 50 };
});

function Sea({ layer }: { layer: Layer }) {
  return (
    <svg viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="tw-sea" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#0f5a62" />
          <stop offset="1" stopColor="#08343d" />
        </linearGradient>
        <radialGradient id="tw-shallow" cx="0.2" cy="0.9" r="0.7">
          <stop offset="0" stopColor="#3fb3ab" stopOpacity="0.9" />
          <stop offset="1" stopColor="#3fb3ab" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="tw-sand" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e8dfc4" />
          <stop offset="1" stopColor="#b9ae90" />
        </linearGradient>
        <linearGradient id="tw-hull" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#cfdcdc" />
        </linearGradient>
        <radialGradient id="tw-warm" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#f5a462" stopOpacity="0.55" />
          <stop offset="1" stopColor="#f5a462" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tw-cool" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#7fd3ff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#7fd3ff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tw-feed" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#a6f27a" stopOpacity="0.5" />
          <stop offset="1" stopColor="#a6f27a" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Open water, lighter over the sandbank */}
      <rect width={SCENE.w} height={SCENE.h} fill="url(#tw-sea)" />
      <rect width={SCENE.w} height={SCENE.h} fill="url(#tw-shallow)" />
      <path d="M0 560 C 180 600 260 700 420 760 S 760 860 900 1000 L0 1000 Z" fill="#1d8f8a" opacity="0.35" />

      {/* Current lines on the surface */}
      <g fill="none" stroke="#bff3ec" strokeLinecap="round" opacity="0.14" strokeWidth="2">
        {[120, 180, 800, 870, 940].map((y, k) => (
          <path key={y} d={`M${-50 + k * 40} ${y} q 200 -26 400 0 t 400 0 t 400 0 t 400 0 t 400 0`} />
        ))}
      </g>

      {/* Shore, scrub and the jetty */}
      <path d="M0 700 C 120 690 210 760 300 820 C 380 870 470 900 560 1000 L0 1000 Z" fill="url(#tw-sand)" />
      <path d="M0 700 C 120 690 210 760 300 820 C 380 870 470 900 560 1000" fill="none" stroke="#f6f1df" strokeWidth="6" opacity="0.7" />
      <path d="M0 790 C 90 790 160 840 230 890 C 290 930 330 960 360 1000 L0 1000 Z" fill="#33463b" />
      <path d="M0 860 C 70 860 120 900 170 940 L190 1000 L0 1000 Z" fill="#26362d" />
      <g>
        <rect x="236" y="640" width="26" height="190" rx="3" fill="#6f6553" transform="rotate(-38 249 830)" />
        <rect x="236" y="640" width="26" height="190" rx="3" fill="none" stroke="#a89c80" strokeWidth="2" transform="rotate(-38 249 830)" />
        <rect x="330" y="600" width="70" height="40" rx="6" fill="#d8d2bf" transform="rotate(-38 365 620)" />
      </g>

      {/* The farm: kelp under each rope, buoys along it */}
      <g transform="rotate(-6 830 470)">
        {LINES.map(l => (
          <g key={l.i}>
            <path d={`M${l.x1} ${l.y} L${l.x2} ${l.y}`} stroke="#123a2c" strokeWidth="22" strokeLinecap="round" opacity={l.i === 6 ? 0.85 : 0.55} />
            <path d={`M${l.x1} ${l.y + 4} L${l.x2} ${l.y + 4}`} stroke="#2a6b45" strokeWidth="8" strokeLinecap="round" opacity="0.5" />
            <path d={`M${l.x1} ${l.y} L${l.x2} ${l.y}`} stroke="#dff7f2" strokeWidth="1.6" opacity="0.6" />
            {Array.from({ length: Math.floor((l.x2 - l.x1) / 70) + 1 }, (_, b) => (
              <g key={b}>
                <ellipse cx={l.x1 + b * 70} cy={l.y + 5} rx="7" ry="3" fill="#04191c" opacity="0.5" />
                <circle cx={l.x1 + b * 70} cy={l.y} r="5" fill={b === 0 ? "#f6b26b" : "#f4fbfa"} />
              </g>
            ))}
          </g>
        ))}
        {/* Growth layer: the ropes that are ready glow */}
        <g className="tw-tint" style={{ opacity: layer === "growth" ? 1 : 0 }}>
          {LINES.filter(l => [3, 6, 11, 12, 15].includes(l.i)).map(l => (
            <path key={l.i} d={`M${l.x1} ${l.y} L${l.x2} ${l.y}`} stroke="#7af0e4" strokeWidth="14" strokeLinecap="round" opacity={l.i === 6 ? 0.75 : 0.35} />
          ))}
        </g>
      </g>

      {/* Harvest boat on line 07, with its wake */}
      <g transform="translate(700 548) rotate(-6)">
        <path d="M-10 6 L-120 -20 M-10 14 L-120 40" stroke="#e8fbf8" strokeWidth="3" opacity="0.35" strokeLinecap="round" />
        <g className="tw-boat">
          <ellipse cx="22" cy="18" rx="44" ry="10" fill="#03181b" opacity="0.4" />
          <path d="M-14 0 L48 0 Q66 10 48 20 L-14 20 Q-20 10 -14 0 Z" fill="url(#tw-hull)" />
          <rect x="2" y="4" width="22" height="12" rx="3" fill="#2a5560" />
          <rect x="4" y="5" width="18" height="4" rx="2" fill="#9fd9e0" opacity="0.8" />
        </g>
      </g>

      {/* Layer tints */}
      <g className="tw-tint" style={{ opacity: layer === "temp" ? 1 : 0 }}>
        <ellipse cx="780" cy="560" rx="380" ry="230" fill="url(#tw-warm)" />
        <ellipse cx="1260" cy="300" rx="300" ry="200" fill="url(#tw-cool)" />
      </g>
      <g className="tw-tint" style={{ opacity: layer === "depth" ? 1 : 0 }}>
        {[0, 1, 2, 3].map(k => (
          <path key={k} d={`M${200 + k * 300} 0 C ${120 + k * 300} 300 ${360 + k * 300} 600 ${260 + k * 300} 1000`} fill="none" stroke="#9fd9ff" strokeWidth="2" strokeDasharray="10 12" opacity="0.45" />
        ))}
      </g>
      <g className="tw-tint" style={{ opacity: layer === "nutrients" ? 1 : 0 }}>
        <ellipse cx="420" cy="420" rx="320" ry="220" fill="url(#tw-feed)" />
        <ellipse cx="1100" cy="250" rx="260" ry="160" fill="url(#tw-feed)" />
      </g>
    </svg>
  );
}

export function Scene({ layer, active, onPick }: { layer: Layer; active: string | null; onPick: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const sceneResize = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    sceneResize.observe(el);
    return () => sceneResize.disconnect();
  }, []);

  const place = (p: Pin) => {
    const { left, top } = slicePoint(p, SCENE, size);
    const edge = left < 110 ? "l" : left > size.w - 110 ? "r" : undefined;
    return { left, top, edge, hidden: left < 0 || top < 30 || left > size.w || top > size.h };
  };

  return (
    <div ref={box} className="tw-scene">
      <Sea layer={layer} />
      <div className="tw-shade" />
      <div className="tw-pins">
        {size.w > 0 &&
          PINS.map(p => {
            const at = place(p);
            if (at.hidden) return null;
            return (
              <button
                key={p.id}
                type="button"
                className="tw-pin"
                style={{ left: at.left, top: at.top }}
                data-alert={p.alert ? "" : undefined}
                data-edge={at.edge}
                aria-pressed={active === p.id}
                onClick={() => onPick(p.id)}
              >
                <span className="tw-pin-label material-glass surface border">
                  <b>{p.name}</b>
                  <i>{p.alert ?? p.read[layer]}</i>
                </span>
                <span className="tw-pin-dot" />
              </button>
            );
          })}
      </div>
    </div>
  );
}

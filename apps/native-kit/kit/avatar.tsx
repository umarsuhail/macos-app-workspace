"use client";
import * as React from "react";
import { cn } from "./utils";

const statusColor = {
  online: "bg-success",
  away: "bg-warning",
  busy: "bg-destructive",
  offline: "bg-muted-foreground",
};

export type AvatarProps = {
  src?: string;
  alt?: string;
  /** A name ("Sara Ali" → "SA") or up to two characters, shown when there is no image. */
  fallback?: string;
  size?: number;
  shape?: "circle" | "square";
  /** A ring around the picture: the theme gradient (like a story ring) or the primary color. */
  ring?: "gradient" | "primary";
  /** A presence dot in the corner. */
  status?: keyof typeof statusColor;
  className?: string;
};

function initials(text = "") {
  const t = text.trim();
  if (t.length <= 2) return t.toUpperCase();
  const parts = t.split(/\s+/);
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0].slice(0, 2)).toUpperCase();
}

export function Avatar({ src, alt, fallback, size = 40, shape = "circle", ring, status, className }: AvatarProps) {
  const [failed, setFailed] = React.useState(false);
  const showImage = !!src && !failed;
  const round = shape === "circle" ? "rounded-full" : "rounded-[28%]";
  const pad = ring ? Math.max(2, Math.round(size / 18)) : 0;

  const face = (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden surface-muted",
        round,
        ring && "ring-2 ring-background"
      )}
      style={{ width: size, height: size }}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt ?? fallback ?? ""} className="size-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <span role="img" aria-label={alt ?? fallback} className="font-medium text-muted-foreground" style={{ fontSize: size * 0.38 }}>
          {initials(fallback)}
        </span>
      )}
    </span>
  );

  return (
    <span data-slot="avatar" className={cn("relative inline-flex shrink-0", round, className)}>
      {ring ? (
        <span className={cn("inline-flex", round, ring === "gradient" ? "bg-gradient" : "bg-primary")} style={{ padding: pad }}>
          {face}
        </span>
      ) : (
        face
      )}
      {status ? (
        <span
          role="img"
          aria-label={status}
          className={cn("absolute bottom-0 right-0 rounded-full ring-2 ring-background", statusColor[status])}
          style={{ width: Math.max(8, size * 0.26), height: Math.max(8, size * 0.26) }}
        />
      ) : null}
    </span>
  );
}

export type AvatarGroupProps = {
  children: React.ReactNode;
  /** Show at most this many; the rest become "+N". */
  max?: number;
  /** Size of the "+N" bubble — match your avatars. Default 40. */
  size?: number;
  className?: string;
};

/** Overlapping avatars with a "+N" for the rest. */
export function AvatarGroup({ children, max = 4, size = 40, className }: AvatarGroupProps) {
  const items = React.Children.toArray(children);
  const shown = items.slice(0, max);
  const rest = items.length - shown.length;
  return (
    <div data-slot="avatar-group" className={cn("flex items-center", className)} style={{ paddingLeft: size * 0.25 }}>
      {shown.map((child, i) => (
        <span key={i} className="rounded-full ring-2 ring-background" style={{ marginLeft: -size * 0.25 }}>
          {child}
        </span>
      ))}
      {rest > 0 ? (
        <span
          className="inline-flex items-center justify-center rounded-full bg-muted font-medium text-muted-foreground ring-2 ring-background"
          style={{ width: size, height: size, marginLeft: -size * 0.25, fontSize: size * 0.32 }}
          aria-label={`${rest} more`}
        >
          +{rest}
        </span>
      ) : null}
    </div>
  );
}

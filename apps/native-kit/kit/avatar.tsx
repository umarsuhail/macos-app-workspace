"use client";
import * as React from "react";
import { cn } from "./utils";

export type AvatarProps = {
  src?: string;
  alt?: string;
  /** A name ("Sara Ali" → "SA") or up to two characters, shown when there is no image. */
  fallback?: string;
  size?: number;
  className?: string;
};

function initials(text = "") {
  const t = text.trim();
  if (t.length <= 2) return t.toUpperCase();
  const parts = t.split(/\s+/);
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0].slice(0, 2)).toUpperCase();
}

export function Avatar({ src, alt, fallback, size = 40, className }: AvatarProps) {
  const [failed, setFailed] = React.useState(false);
  const showImage = !!src && !failed;

  return (
    <span
      data-slot="avatar"
      className={cn("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full surface-muted", className)}
      style={{ width: size, height: size }}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt ?? fallback ?? ""} className="size-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <span
          role="img"
          aria-label={alt ?? fallback}
          className="font-medium text-muted-foreground"
          style={{ fontSize: size * 0.38 }}
        >
          {initials(fallback)}
        </span>
      )}
    </span>
  );
}

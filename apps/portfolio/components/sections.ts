/**
 * The portfolio's seven stops, in one place: the flight, the route map and the
 * portals all read their scroll positions from here.
 */
export type SectionId = "home" | "about" | "skills" | "projects" | "experience" | "opensource" | "contact";
export type Section = { id: SectionId; label: string; progress: number };

export const SECTIONS: Section[] = [
  { id: "home", label: "Hello", progress: 0 },
  { id: "about", label: "About Me", progress: 0.11 },
  { id: "skills", label: "Skills", progress: 0.22 },
  { id: "projects", label: "Projects", progress: 0.56 },
  { id: "experience", label: "Experience", progress: 0.69 },
  { id: "opensource", label: "Open Source", progress: 0.81 },
  { id: "contact", label: "Contact", progress: 0.92 },
];

export const progressOf = (id: string) => SECTIONS.find((s) => s.id === id)?.progress;

/** The last section whose stop the flight has reached. */
export function activeSection(progress: number): SectionId {
  let active = SECTIONS[0].id;
  for (const s of SECTIONS) if (progress >= s.progress) active = s.id;
  return active;
}

/** The section `delta` steps away, staying at the first or last one. */
export function neighbor(id: string, delta: number): SectionId {
  const i = SECTIONS.findIndex((s) => s.id === id);
  if (i < 0) return SECTIONS[0].id;
  return SECTIONS[Math.min(SECTIONS.length - 1, Math.max(0, i + delta))].id;
}

/** Arrow keys, Page Up/Down, J/K, Home/End and 1–7 move between sections. */
export function sectionForKey(key: string, current: string): SectionId | null {
  if (key === "ArrowDown" || key === "PageDown" || key === "j" || key === "J") return neighbor(current, 1);
  if (key === "ArrowUp" || key === "PageUp" || key === "k" || key === "K") return neighbor(current, -1);
  if (key === "Home") return SECTIONS[0].id;
  if (key === "End") return SECTIONS[SECTIONS.length - 1].id;
  if (/^[1-9]$/.test(key)) return SECTIONS[Number(key) - 1]?.id ?? null;
  return null;
}

export function sectionFromHash(hash: string): SectionId | null {
  const id = hash.replace(/^#/, "").toLowerCase();
  return SECTIONS.find((s) => s.id === id)?.id ?? null;
}

/**
 * Lets one app open another. Inside the desktop the window manager handles the
 * event and returns true; on a standalone /apps/<id> page nothing does, and
 * the caller falls back to a link.
 */
export const OPEN_APP_EVENT = "workspace:open-app";

export type OpenAppDetail = { id: string };

/** Opens (or brings forward) the app with this id. False when no desktop is listening. */
export function openApp(id: string): boolean {
  if (typeof window === "undefined") return false;
  const event = new CustomEvent<OpenAppDetail>(OPEN_APP_EVENT, { detail: { id }, cancelable: true });
  // The desktop calls preventDefault() when it opens the app.
  return !window.dispatchEvent(event);
}

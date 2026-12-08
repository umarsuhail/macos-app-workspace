/** Shared playhead. Written by the stage every frame, read by the timeline — no React re-renders. */
export const clock = { phase: 0 };

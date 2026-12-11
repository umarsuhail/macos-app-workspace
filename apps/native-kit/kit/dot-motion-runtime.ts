/**
 * Dotmotion's particle engine, presets and Google Fonts catalogue, straight
 * from the Dotmotion app, so the kit's animations are always the editor's own.
 *
 * In the registry this file is replaced by a standalone bundle of the same
 * exports (scripts/build-kit-motion.mjs), so installed components need no
 * Dotmotion code.
 */
export { mountCanvas } from "../../dotmotion/lib/sim/live/web";
export { motionConfig, MOTION_PRESETS } from "../../dotmotion/lib/kit";
export { findGoogleFont, fontValue, GOOGLE_FONTS } from "../../dotmotion/lib/fonts";

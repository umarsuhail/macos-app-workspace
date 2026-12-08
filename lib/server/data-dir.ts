import { mkdirSync } from "node:fs";
import path from "node:path";

// Everything the workspace stores (database, uploaded images) lives under one folder:
// DATA_DIR when set, otherwise ./data next to where the server runs.
export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "data"));

export function dataPath(...parts: string[]) {
  const target = path.join(DATA_DIR, ...parts);
  mkdirSync(path.dirname(target), { recursive: true });
  return target;
}

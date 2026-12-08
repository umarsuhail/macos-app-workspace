import type { Metadata } from "next";
import type { AppModule } from "./app-registry";

// An app's display name: its layout's metadata.title, or the folder name (my-app → "My App").
const titleCase = (id: string) => id.split(/[-_\s]+/).map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
function titleOf(metadata?: Metadata) {
  const title = metadata?.title;
  if (!title) return undefined;
  if (typeof title === "string") return title;
  return "absolute" in title ? title.absolute : title.default;
}
export const appName = (app: AppModule) => titleOf(app.layout?.metadata) ?? titleCase(app.id);

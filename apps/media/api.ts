export type Project = { id: string; name: string; createdAt: number; imageCount: number; totalSize: number };
export type ImageItem = {
  id: string; projectId: string; name: string; contentType: string; size: number; createdAt: number;
  width: number | null; height: number | null; favorite: boolean; tags: string[];
};
export type TagCount = { name: string; count: number };
export type SortOrder = "newest" | "oldest" | "name" | "largest" | "smallest";
export type ImageFilter = { query: string; sort: SortOrder; favorites: boolean; tag: string | null };

export const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/avif"];

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/media${path}`, { ...init, headers: { "x-media-client": "1", ...init.headers } });
  } catch {
    throw new ApiError(0, "Couldn't reach the server. Check your connection and try again.");
  }
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok) throw new ApiError(response.status, data?.error ?? "Something went wrong. Try again.");
  return data as T;
}

const json = (method: string, body: unknown): RequestInit => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export const listProjects = () => call<{ projects: Project[] }>("/projects").then(result => result.projects);
export const createProject = (name: string) => call<{ project: Project }>("/projects", json("POST", { name })).then(result => result.project);
export const renameProject = (id: string, name: string) => call<{ name: string }>(`/projects/${id}`, json("PATCH", { name })).then(result => result.name);
export const deleteProject = (id: string) => call(`/projects/${id}`, { method: "DELETE" });

export function listImages(projectId: string, offset: number, filter: ImageFilter) {
  const params = new URLSearchParams({ offset: String(offset), sort: filter.sort });
  if (filter.query) params.set("q", filter.query);
  if (filter.favorites) params.set("favorites", "1");
  if (filter.tag) params.set("tag", filter.tag);
  // The first page (offset 0) also returns the project's tags and favorites count.
  return call<{ images: ImageItem[]; hasMore: boolean; tags?: TagCount[]; favorites?: number }>(`/projects/${projectId}/images?${params}`);
}
// duplicate is true when the same file is already in the project; nothing new is stored.
export const uploadImage = (projectId: string, file: File) => call<{ image: ImageItem; duplicate: boolean }>(`/projects/${projectId}/images`, { method: "POST", headers: { "content-type": "application/octet-stream", "x-file-name": encodeURIComponent(file.name) }, body: file });
export const renameImage = (id: string, name: string) => call<{ name: string }>(`/images/${id}`, json("PATCH", { name })).then(result => result.name);
export const moveImage = (id: string, projectId: string) => call(`/images/${id}`, json("PATCH", { projectId }));
export const deleteImage = (id: string) => call(`/images/${id}`, { method: "DELETE" });
export const setFavorite = (id: string, favorite: boolean) => call<{ favorite: boolean }>(`/images/${id}`, json("PATCH", { favorite })).then(result => result.favorite);
export const setTags = (id: string, tags: string[]) => call<{ tags: string[] }>(`/images/${id}`, json("PATCH", { tags })).then(result => result.tags);

export const fileUrl = (id: string) => `/api/media/images/${id}/file`;
export const downloadUrl = (id: string) => `${fileUrl(id)}?download=1`;
/** A ZIP of the chosen images, or of the whole project when none are given. */
export const archiveUrl = (projectId: string, ids?: string[]) => `/api/media/projects/${projectId}/archive${ids?.length ? `?ids=${ids.join(",")}` : ""}`;

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

// Runs one task per item, a few at a time, and returns how many succeeded.
export async function inBatches<T>(items: T[], limit: number, task: (item: T) => Promise<void>) {
  let next = 0, succeeded = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      try { await task(item); succeeded++; } catch { /* The caller reports the shortfall. */ }
    }
  }));
  return succeeded;
}

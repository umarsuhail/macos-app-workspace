import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

// Define tables here, then run `npm run db:generate`.

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull(),
  name: text("name").notNull(),
  createdAt: integer("created_at").notNull(),
}, table => [uniqueIndex("projects_owner_name").on(table.ownerId, table.name)]);

// Image files live on disk under data/files (lib/server/storage.ts). These rows hold
// what's needed to list and manage them.
export const images = sqliteTable("images", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id),
  ownerId: text("owner_id").notNull(),
  name: text("name").notNull(),
  key: text("key").notNull(),
  contentType: text("content_type").notNull(),
  size: integer("size").notNull(),
  createdAt: integer("created_at").notNull(),
  // Pixel size read from the file's header; null for images uploaded before it was recorded.
  width: integer("width"),
  height: integer("height"),
  favorite: integer("favorite", { mode: "boolean" }).notNull().default(false),
  // A JSON array of tag strings.
  tags: text("tags").notNull().default("[]"),
  // SHA-256 of the file, so the same image isn't stored twice in one project.
  hash: text("hash"),
}, table => [
  index("images_project_created").on(table.projectId, table.createdAt),
  index("images_project_hash").on(table.projectId, table.hash),
]);

// Assistant: one conversation can move between providers, so messages are stored in a
// provider-neutral shape and each one records which provider and model wrote it.
export const aiConversations = sqliteTable("ai_conversations", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull(),
  title: text("title").notNull(),
  provider: text("provider").notNull(), // the provider and model last used, so the chat resumes with them
  model: text("model").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, table => [index("ai_conversations_owner_updated").on(table.ownerId, table.updatedAt)]);

export const aiMessages = sqliteTable("ai_messages", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull().references(() => aiConversations.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // "user" | "assistant"
  content: text("content").notNull(),
  provider: text("provider"), // null for the user's own messages
  model: text("model"),
  status: text("status").notNull().default("done"), // "done" | "stopped" | "error"
  createdAt: integer("created_at").notNull(),
}, table => [index("ai_messages_conversation_created").on(table.conversationId, table.createdAt)]);

// API keys the user saved in the Assistant. They are never sent back to the browser.
export const aiKeys = sqliteTable("ai_keys", {
  ownerId: text("owner_id").notNull(),
  provider: text("provider").notNull(),
  apiKey: text("api_key").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, table => [uniqueIndex("ai_keys_owner_provider").on(table.ownerId, table.provider)]);

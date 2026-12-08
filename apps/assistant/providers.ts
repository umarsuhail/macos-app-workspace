// Shared by the Assistant app and its API routes.

export const PROVIDERS = [
  { id: "openai", name: "ChatGPT", company: "OpenAI", defaultModel: "gpt-5", keyUrl: "https://platform.openai.com/api-keys", keyHint: "sk-…" },
  { id: "anthropic", name: "Claude", company: "Anthropic", defaultModel: "claude-opus-5-5", keyUrl: "https://console.anthropic.com/settings/keys", keyHint: "sk-ant-…" },
  { id: "xai", name: "Grok", company: "xAI", defaultModel: "grok-4", keyUrl: "https://console.x.ai", keyHint: "xai-…" },
] as const;

export type ProviderId = (typeof PROVIDERS)[number]["id"];
export type Provider = (typeof PROVIDERS)[number];

export const providerById = (id: string | null | undefined): Provider | undefined => PROVIDERS.find(provider => provider.id === id);
export const isProviderId = (value: unknown): value is ProviderId => typeof value === "string" && !!providerById(value);

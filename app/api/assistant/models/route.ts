import { isProviderId } from "@/apps/assistant/providers";
import { getApiKey, listModels } from "../providers";
import { HttpError, route } from "../shared";

export const GET = route(async (request, _params, owner) => {
  const provider = new URL(request.url).searchParams.get("provider");
  if (!isProviderId(provider)) throw new HttpError(400, "Unknown provider.");
  return Response.json({ models: await listModels(provider, await getApiKey(owner, provider)) });
});

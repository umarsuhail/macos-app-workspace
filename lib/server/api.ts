// Shared plumbing for the apps' route handlers.

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// The workspace is single-user: it runs on this machine (or behind your own reverse
// proxy), and every record belongs to this owner. WORKSPACE_USER renames it.
export const OWNER = process.env.WORKSPACE_USER || "local";

// Other websites can't send a custom header without a CORS approval, which these
// routes never give, so a page elsewhere can't act on the workspace from your browser.
export function requireAppRequest(request: Request, header: string, appName: string) {
  const site = request.headers.get("sec-fetch-site");
  if (request.headers.get(header) !== "1" || (site && site !== "same-origin")) {
    throw new HttpError(403, `This API only accepts requests from ${appName}.`);
  }
}

function errorText(error: unknown) {
  const cause = error instanceof Error ? error.cause : undefined;
  return `${error instanceof Error ? error.message : String(error)} ${cause instanceof Error ? cause.message : String(cause ?? "")}`;
}
export const isUniqueViolation = (error: unknown) => /UNIQUE constraint/i.test(errorText(error));

export async function readJson<T>(request: Request): Promise<Partial<T>> {
  const body = await request.json().catch(() => null);
  return body && typeof body === "object" ? (body as Partial<T>) : {};
}

type Context<P> = { params: Promise<P> };
type Handler<P> = (request: Request, params: P, owner: string) => Promise<Response>;

// Wraps a route handler: checks the caller and turns failures into a readable JSON
// error without internals. `header` is the app's custom request header; pass null for
// routes loaded by <img> tags and links, which can't send one.
export function apiRoute(header: string | null, appName: string) {
  return function route<P = object>(handler: Handler<P>) {
    return async (request: Request, context: Context<P>) => {
      try {
        if (header) requireAppRequest(request, header, appName);
        return await handler(request, await context.params, OWNER);
      } catch (error) {
        if (error instanceof HttpError) return Response.json({ error: error.message }, { status: error.status });
        console.error(`${appName} API error:`, error);
        return Response.json({ error: "Something went wrong on the server. Try again." }, { status: 500 });
      }
    };
  };
}

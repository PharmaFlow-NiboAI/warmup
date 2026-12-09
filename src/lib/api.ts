import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { SESSION_COOKIE, validateSessionToken, type SessionUser } from "./session";

/**
 * Every API error has the same shape, so the UI can show it:
 *   { "error": { "message": "...", "fields": { "email": "..." } } }
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const notFound = () => new ApiError(404, "Not found");

type Handler<C> = (req: NextRequest, ctx: C) => Promise<Response>;

/** Wrap every route handler: checks the request's origin and turns errors into JSON responses. */
export function route<C>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      checkOrigin(req);
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) {
        return NextResponse.json(
          { error: { message: err.message, ...(err.fields ? { fields: err.fields } : {}) } },
          { status: err.status },
        );
      }
      console.error(err);
      return NextResponse.json({ error: { message: "Something went wrong. Please try again." } }, { status: 500 });
    }
  };
}

/** Returns the logged-in user or stops the request with a 401. Call this first in every data route. */
export async function requireUser(req: NextRequest): Promise<SessionUser> {
  const user = await validateSessionToken(await getDb(), req.cookies.get(SESSION_COOKIE)?.value);
  if (!user) throw new ApiError(401, "Please log in");
  return user;
}

/** Reads a JSON body and checks it against a schema. Bad input becomes a 400 with per-field messages. */
export async function readBody<S extends z.ZodType>(req: NextRequest, schema: S): Promise<z.infer<S>> {
  if (!req.headers.get("content-type")?.includes("application/json")) {
    throw new ApiError(415, "Send JSON");
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, "Send valid JSON");
  }
  const parsed = schema.safeParse(body ?? {});
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fields[key] ??= issue.message;
    }
    throw new ApiError(400, Object.values(fields)[0] ?? "Check the form", fields);
  }
  return parsed.data;
}

/**
 * Cross-site request forgery guard: a browser always sends Origin on POST, PATCH and DELETE,
 * so if it's there it has to be our own site. (The SameSite=Lax cookie is the second layer.)
 */
function checkOrigin(req: NextRequest) {
  if (req.method === "GET" || req.method === "HEAD") return;
  const origin = req.headers.get("origin");
  if (!origin) return;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ApiError(403, "Request blocked");
  }
  if (originHost !== host) throw new ApiError(403, "Request blocked");
}

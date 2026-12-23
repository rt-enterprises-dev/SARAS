// The only way the website talks to its server.
import { hydrate } from "@/db/store";
import { SERVER_MODE } from "@/lib/runtime";

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function send(path: string, init: RequestInit): Promise<Response> {
  if (SERVER_MODE) return fetch(path, { ...init, credentials: "same-origin" });
  const { previewFetch } = await import("@/preview/server");
  return previewFetch(path, init);
}

export async function request(method: string, path: string, body?: unknown): Promise<Response> {
  const form = body instanceof FormData;
  const headers: Record<string, string> = { "x-saras": "admin" };
  if (body !== undefined && !form) headers["content-type"] = "application/json";
  let res: Response;
  try {
    res = await send(path, { method, headers, body: body === undefined ? undefined : form ? body : JSON.stringify(body) });
  } catch {
    throw new ApiError(SERVER_MODE ? "We could not reach SARAS. Check your internet connection and try again." : "The preview could not start its database. It needs an internet connection the first time.", 0);
  }
  if (!res.ok) {
    let message = "Something went wrong. Please try again.";
    try {
      message = ((await res.json()) as { error?: string }).error ?? message;
    } catch {
      /* keep the general message */
    }
    throw new ApiError(message, res.status);
  }
  return res;
}

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  return (await (await request(method, path, body)).json()) as T;
}

/** Loads the published directory and shows it. */
export async function loadCatalogue(preview = false): Promise<void> {
  hydrate(await api("GET", `/api/public/catalogue${preview ? "?preview=1" : ""}`));
}

/** Sends any public form. Returns the reference the visitor can use to follow it. */
export async function sendRequest(body: Record<string, unknown>): Promise<string> {
  const { reference } = await api<{ reference: string }>("POST", "/api/public/requests", { ...body, elapsedMs: Math.round(performance.now()) });
  return reference;
}

/** Said after a form is sent. The preview must never suggest that a message reached SARAS. */
export const sentMessage = (reference: string) =>
  SERVER_MODE ? `Thank you. We received your message. Your reference is ${reference}.` : `Preview only: this was saved in your own browser as ${reference} and was not sent to SARAS.`;

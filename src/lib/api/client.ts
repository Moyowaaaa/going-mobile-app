import { API_BASE_URL } from "./config";
import { clearStoredSession, peekSessionToken, readStoredSession } from "./session-store";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Every successful call is wrapped by the API's global interceptor. */
type Envelope = {
  statusCode: number;
  message: string;
  data: unknown;
};

export type QueryParams = Record<
  string,
  string | number | boolean | null | undefined
>;

export type RequestOptions = {
  method?: HttpMethod;
  body?: unknown;
  query?: QueryParams;
  signal?: AbortSignal;
  /** Defaults to `"optional"`: a token is sent when held, never demanded. */
  auth?: "required" | "optional" | "none";
  /** Milliseconds before the request is abandoned. Defaults to 15s. */
  timeoutMs?: number;
  /** A rejected logout must not recursively trigger another sign-out. */
  suppressUnauthorized?: boolean;
};

const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * A failed API call. Domain and validation errors come back unwrapped from
 * Nest as `{ statusCode, message, error }`, where `message` may be a string or
 * an array of strings.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly messages: string[];
  readonly payload: unknown;

  constructor(status: number, messages: string[], payload: unknown) {
    super(messages[0] ?? `Request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.messages = messages;
    this.payload = payload;
  }

  get isUnauthorized() {
    return this.status === 401;
  }

  get isForbidden() {
    return this.status === 403;
  }

  get isNotFound() {
    return this.status === 404;
  }

  /** 400 covers validation and domain rejections (e.g. sold out, sales closed). */
  get isBadRequest() {
    return this.status === 400;
  }

  get isConflict() {
    return this.status === 409;
  }

  /** `status === 0` means the request never reached the API. */
  get isNetworkError() {
    return this.status === 0;
  }

  get isTimeout() {
    return this.status === 0 && this.messages[0]?.includes("timed out") === true;
  }

  /** Retrying will not change the outcome. */
  get isClientError() {
    return this.status >= 400 && this.status < 500 && this.status !== 429;
  }
}

type UnauthorizedListener = () => void;

const unauthorizedListeners = new Set<UnauthorizedListener>();

/**
 * Fires when a request that carried a token is rejected with 401 — the session
 * is over. A 401 from a request without a token (a failed login, say) is just a
 * normal error and never reaches these listeners.
 */
export function onUnauthorized(listener: UnauthorizedListener) {
  unauthorizedListeners.add(listener);

  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function notifyUnauthorized() {
  for (const listener of unauthorizedListeners) {
    try {
      listener();
    } catch {
      // A broken listener must not stop the others from signing out.
    }
  }
}

function isFormData(body: unknown): body is FormData {
  return typeof FormData !== "undefined" && body instanceof FormData;
}

function buildUrl(path: string, query?: QueryParams) {
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;

  // Built by hand: React Native's URL polyfill does not reliably expose
  // `searchParams`, and the web build behaves the same this way.
  const pairs = Object.entries(query ?? {})
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);

  return pairs.length > 0 ? `${url}?${pairs.join("&")}` : url;
}

function readMessages(body: unknown): string[] {
  if (typeof body === "string" && body.trim()) {
    return [body.trim()];
  }

  if (body && typeof body === "object") {
    const message = (body as { message?: unknown }).message;

    if (Array.isArray(message)) {
      return message.map(String);
    }

    if (typeof message === "string" && message.trim()) {
      return [message.trim()];
    }
  }

  return [];
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function unwrap<T>(body: unknown): T {
  if (body && typeof body === "object" && "statusCode" in body && "data" in body) {
    return (body as Envelope).data as T;
  }

  return body as T;
}

async function resolveToken(auth: NonNullable<RequestOptions["auth"]>) {
  if (auth === "none") {
    return null;
  }

  return peekSessionToken() ?? (await readStoredSession())?.token ?? null;
}

/**
 * One request against the Going API, with the response envelope unwrapped so
 * callers get the payload directly.
 */
export async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const {
    method = "GET",
    body,
    query,
    signal,
    auth = "optional",
    timeoutMs = DEFAULT_TIMEOUT_MS,
    suppressUnauthorized = false,
  } = options;

  const headers: Record<string, string> = { Accept: "application/json" };

  // FormData carries its own boundary; setting Content-Type by hand breaks
  // multipart uploads on both native and web.
  if (body !== undefined && !isFormData(body)) {
    headers["Content-Type"] = "application/json";
  }

  const token = await resolveToken(auth);

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  } else if (auth === "required") {
    throw new ApiError(401, ["You need to sign in to do that"], null);
  }

  // `fetch` has no timeout of its own, so a stalled request would hang the
  // query forever. The caller's signal (TanStack's) is chained onto ours.
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const forwardAbort = () => controller.abort();

  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener("abort", forwardAbort, { once: true });
    }
  }

  let response: Response;

  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : isFormData(body) ? body : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    if (timedOut) {
      throw new ApiError(
        0,
        ["The Going API timed out. Check your connection and try again."],
        null,
      );
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw error;
    }

    throw new ApiError(
      0,
      ["Could not reach the Going API. Check your connection and try again."],
      null,
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forwardAbort);
  }

  const payload = await parseBody(response);

  if (!response.ok) {
    // Only a rejected *session* ends the session. A 401 on a request that sent
    // no token is an ordinary failure — a wrong password, most often.
    if (response.status === 401 && token && !suppressUnauthorized) {
      await clearStoredSession();
      notifyUnauthorized();
    }

    const messages = readMessages(payload);

    throw new ApiError(
      response.status,
      messages.length > 0 ? messages : [`Request failed with status ${response.status}`],
      payload,
    );
  }

  return unwrap<T>(payload);
}

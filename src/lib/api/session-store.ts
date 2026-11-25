import { Platform } from "react-native";

import type { PublicUser } from "./types";

const STORAGE_KEY = "going.session";
const KEYCHAIN_KEY = "going.session";

export type StoredSession = {
  token: string;
  /** Absent in sessions saved before refresh tokens were wired in. */
  refreshToken?: string;
  user: PublicUser;
};

/** `undefined` means "not read from storage yet". */
let cachedSession: StoredSession | null | undefined;

async function nativeSecureStore() {
  return import("expo-secure-store");
}

function webStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    // Private mode or blocked site data.
    return null;
  }
}

function parse(raw: string | null): StoredSession | null {
  if (!raw) {
    return null;
  }

  try {
    const value = JSON.parse(raw) as Partial<StoredSession>;

    if (typeof value?.token !== "string" || !value.user?.id) {
      return null;
    }

    return {
      token: value.token,
      refreshToken:
        typeof value.refreshToken === "string" ? value.refreshToken : undefined,
      user: value.user,
    };
  } catch {
    return null;
  }
}

/**
 * The whole session — token plus the user it belongs to — because the token
 * only carries `sub` and `email`, while the profile needs a name.
 *
 * `expo-secure-store` covers iOS and Android but has no web implementation, so
 * the web build falls back to localStorage.
 */
export async function readStoredSession(): Promise<StoredSession | null> {
  if (cachedSession !== undefined) {
    return cachedSession;
  }

  try {
    if (Platform.OS === "web") {
      cachedSession = parse(webStorage()?.getItem(STORAGE_KEY) ?? null);
    } else {
      const SecureStore = await nativeSecureStore();
      cachedSession = parse(await SecureStore.getItemAsync(KEYCHAIN_KEY));
    }
  } catch {
    cachedSession = null;
  }

  return cachedSession;
}

export async function writeStoredSession(session: StoredSession): Promise<void> {
  cachedSession = session;

  try {
    const raw = JSON.stringify(session);

    if (Platform.OS === "web") {
      webStorage()?.setItem(STORAGE_KEY, raw);
    } else {
      const SecureStore = await nativeSecureStore();
      await SecureStore.setItemAsync(KEYCHAIN_KEY, raw);
    }
  } catch {
    // A failed write keeps the in-memory session, so this run still works.
  }
}

export async function clearStoredSession(): Promise<void> {
  cachedSession = null;

  try {
    if (Platform.OS === "web") {
      webStorage()?.removeItem(STORAGE_KEY);
    } else {
      const SecureStore = await nativeSecureStore();
      await SecureStore.deleteItemAsync(KEYCHAIN_KEY);
    }
  } catch {
    // Nothing to clean up if the store was never reachable.
  }
}

/**
 * Synchronous access to the token for the request pipeline. It is `null`
 * until `readStoredSession` has run, which the session provider does on boot.
 */
export function peekSessionToken(): string | null {
  return cachedSession?.token ?? null;
}

import { useEffect, useMemo, useSyncExternalStore, type PropsWithChildren } from "react";

import {
  authApi,
  clearStoredSession,
  onUnauthorized,
  readExpiry,
  readStoredSession,
  writeStoredSession,
} from "@/lib/api";
import type { PublicUser } from "@/lib/api";
import { queryClient } from "@/lib/query/provider";

export type Access = "signed-in" | "guest" | null;

type SignInPayload = {
  token: string;
  refreshToken: string;
  user: PublicUser;
};

type SessionState = {
  access: Access;
  user: PublicUser | null;
  /** Epoch milliseconds, or `null` when signed out. */
  expiresAt: number | null;
  /** Rotated on refresh; never shown to the UI. */
  refreshToken: string | null;
  /** True until the stored session has been read on boot. */
  isHydrating: boolean;
};

/**
 * The session lives outside React so that anything can end it — the 401
 * listener, the expiry timer, a sign-out button — without needing to be inside
 * the provider. React subscribes to it through `useSyncExternalStore`.
 */
let state: SessionState = {
  access: null,
  user: null,
  expiresAt: null,
  refreshToken: null,
  isHydrating: true,
};

const listeners = new Set<() => void>();

function update(patch: Partial<SessionState>) {
  state = { ...state, ...patch };

  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return state;
}

export async function signIn({ token, refreshToken, user }: SignInPayload) {
  await writeStoredSession({ token, refreshToken, user });
  update({
    access: "signed-in",
    user,
    expiresAt: readExpiry(token),
    refreshToken,
    isHydrating: false,
  });
}

let signOutInFlight: Promise<void> | null = null;

/** Revoke the refresh token when possible, then clear the local session. */
export function signOut(): Promise<void> {
  if (signOutInFlight) {
    return signOutInFlight;
  }

  const task = (async () => {
    if (state.refreshToken) {
      try {
        await authApi.logout(state.refreshToken);
      } catch {
        // An expired token or an offline API cannot block signing out.
      }
    }

    await clearStoredSession();
    // Cached responses belong to the user who just left.
    queryClient.clear();
    update({
      access: null,
      user: null,
      expiresAt: null,
      refreshToken: null,
      isHydrating: false,
    });
  })();

  signOutInFlight = task;
  void task.finally(() => {
    signOutInFlight = null;
  });

  return task;
}

export function skip() {
  update({
    access: "guest",
    user: null,
    expiresAt: null,
    refreshToken: null,
    isHydrating: false,
  });
}

async function rotateSession(refreshToken: string, user: PublicUser) {
  const pair = await authApi.refresh(refreshToken);

  await writeStoredSession({
    token: pair.accessToken,
    refreshToken: pair.refreshToken,
    user,
  });
  update({
    access: "signed-in",
    user,
    expiresAt: readExpiry(pair.accessToken),
    refreshToken: pair.refreshToken,
  });
}

/** Exchange a refresh token once, even if two timers fire together. */
let refreshInFlight: Promise<void> | null = null;

function refreshSession(refreshToken: string, user: PublicUser) {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  const task = rotateSession(refreshToken, user);

  refreshInFlight = task;
  void task.finally(() => {
    refreshInFlight = null;
  });

  return task;
}

async function hydrate() {
  const stored = await readStoredSession();

  if (!stored) {
    update({ isHydrating: false });
    return;
  }

  const expiry = readExpiry(stored.token);

  if (expiry === null || !stored.refreshToken) {
    await clearStoredSession();
    update({ isHydrating: false });
    return;
  }

  // The access token is only valid for 15 minutes, so an app reopened after
  // that still has a usable 30-day refresh token. Rotate before showing the
  // signed-in UI; otherwise every cold start would sign the user out.
  if (expiry <= Date.now()) {
    try {
      await rotateSession(stored.refreshToken, stored.user);
    } catch {
      await clearStoredSession();
      update({ isHydrating: false });
    }
    return;
  }

  update({
    access: "signed-in",
    user: stored.user,
    expiresAt: expiry,
    refreshToken: stored.refreshToken,
    isHydrating: false,
  });
}

/**
 * Runs the session's side effects: restoring it on boot, ending it when the
 * token expires, and ending it when the API rejects the token.
 */
export function SessionProvider({ children }: PropsWithChildren) {
  const { access, user, expiresAt, refreshToken } = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot,
  );

  useEffect(() => {
    void hydrate();
  }, []);

  // Access tokens live 15 minutes. Rotate one minute early so requests never
  // fail just because the session was idle; older sessions without a refresh
  // token still end on time.
  useEffect(() => {
    if (expiresAt === null || access !== "signed-in") {
      return;
    }

    const delay = Math.max(expiresAt - 60_000 - Date.now(), 0);

    const timer = setTimeout(() => {
      if (refreshToken && user) {
        void refreshSession(refreshToken, user).catch(() => void signOut());
      } else {
        void signOut();
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [access, user, expiresAt, refreshToken]);

  // A 401 on a request that carried a token means the token is dead.
  useEffect(() => onUnauthorized(() => void signOut()), []);

  return <>{children}</>;
}

export function useSession() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return useMemo(
    () => ({ ...snapshot, signIn, signOut, skip }),
    [snapshot],
  );
}

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";

import {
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
  user: PublicUser;
};

type SessionValue = {
  access: Access;
  user: PublicUser | null;
  /** True until the stored session has been read on boot. */
  isHydrating: boolean;
  signIn: (payload: SignInPayload) => Promise<void>;
  signOut: () => Promise<void>;
  skip: () => void;
};

const SessionContext = createContext<SessionValue | null>(null);

/**
 * The single owner of auth state. The token lives in secure storage, but this
 * provider is the only thing that writes it, and it is the only source of
 * truth for whether the app is signed in.
 */
export function SessionProvider({ children }: PropsWithChildren) {
  const [access, setAccess] = useState<Access>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [isHydrating, setIsHydrating] = useState(true);

  const signOut = useCallback(async () => {
    await clearStoredSession();
    // Cached responses belong to the user who just left.
    queryClient.clear();
    setUser(null);
    setExpiresAt(null);
    setAccess(null);
  }, []);

  const signIn = useCallback(async ({ token, user }: SignInPayload) => {
    await writeStoredSession({ token, user });
    setUser(user);
    setExpiresAt(readExpiry(token));
    setAccess("signed-in");
  }, []);

  const skip = useCallback(() => {
    setUser(null);
    setExpiresAt(null);
    setAccess("guest");
  }, []);

  // Restore the session on boot, dropping one that has already expired.
  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const stored = await readStoredSession();
      const expiry = stored ? readExpiry(stored.token) : null;

      if (cancelled) {
        return;
      }

      if (!stored || expiry === null || expiry <= Date.now()) {
        if (stored) {
          await clearStoredSession();
        }

        setIsHydrating(false);
        return;
      }

      setUser(stored.user);
      setExpiresAt(expiry);
      setAccess("signed-in");
      setIsHydrating(false);
    }

    void hydrate();

    return () => {
      cancelled = true;
    };
  }, []);

  // The API issues 15-minute tokens and has no refresh endpoint, so the
  // session ends when the token does — before a request has to fail.
  useEffect(() => {
    if (expiresAt === null) {
      return;
    }

    const remaining = expiresAt - Date.now();

    if (remaining <= 0) {
      void signOut();
      return;
    }

    const timer = setTimeout(() => {
      void signOut();
    }, remaining);

    return () => clearTimeout(timer);
  }, [expiresAt, signOut]);

  // A 401 on a request that carried a token means the token is dead.
  useEffect(() => onUnauthorized(() => void signOut()), [signOut]);

  const value = useMemo<SessionValue>(
    () => ({ access, user, isHydrating, signIn, signOut, skip }),
    [access, user, isHydrating, signIn, signOut, skip],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = use(SessionContext);

  if (!value) {
    throw new Error("useSession must be used within a SessionProvider");
  }

  return value;
}

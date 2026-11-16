import { QueryClient, QueryClientProvider, focusManager, onlineManager } from "@tanstack/react-query";
import * as Network from "expo-network";
import { useEffect, useState, type PropsWithChildren } from "react";
import { AppState, Platform, type AppStateStatus } from "react-native";

import { ApiError } from "@/lib/api/client";

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Mobile screens remount often; a short stale window avoids refetching
        // the same list every time the user taps back.
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry: (failureCount, error) => {
          if (error instanceof ApiError && error.isClientError) {
            return false;
          }

          return failureCount < 2;
        },
        refetchOnReconnect: true,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

/**
 * Shared client, so non-React code (sign-out, 401 handling, EAS background
 * work) can clear or invalidate caches.
 */
export const queryClient = createQueryClient();

function useOnlineManager() {
  useEffect(() => {
    // Seeds the initial state, then follows changes. `getNetworkStateAsync`
    // can reject on some platforms, and must not overwrite a newer event.
    let initialised = false;

    const subscription = Network.addNetworkStateListener((state) => {
      initialised = true;
      onlineManager.setOnline(state.isConnected !== false);
    });

    Network.getNetworkStateAsync()
      .then((state) => {
        if (!initialised) {
          onlineManager.setOnline(state.isConnected !== false);
        }
      })
      .catch(() => {
        // Leave the default (online) in place.
      });

    return () => {
      subscription.remove();
    };
  }, []);
}

function useAppStateFocus() {
  useEffect(() => {
    // React Native has no window focus events, so app state drives refetching.
    function onChange(status: AppStateStatus) {
      if (Platform.OS !== "web") {
        focusManager.setFocused(status === "active");
      }
    }

    const subscription = AppState.addEventListener("change", onChange);

    return () => {
      subscription.remove();
    };
  }, []);
}

export function QueryProvider({ children }: PropsWithChildren) {
  // One client per app instance, created outside React so Fast Refresh does
  // not throw the cache away.
  const [client] = useState(() => queryClient);

  useOnlineManager();
  useAppStateFocus();

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

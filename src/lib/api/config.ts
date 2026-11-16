import Constants from "expo-constants";
import { Platform } from "react-native";

const DEFAULT_PORT = 4000;

function stripTrailingSlashes(value: string) {
  return value.replace(/\/+$/, "");
}

/**
 * The host the Metro dev server is reachable on: a LAN IP when running against
 * a real device, `localhost`/`127.0.0.1` when everything runs on this machine.
 */
function devServerHost(): string | undefined {
  const hostUri = Constants.expoConfig?.hostUri;

  if (!hostUri) {
    return undefined;
  }

  // Split off the port, keeping IPv6 literals (`[::1]:8081`) intact.
  const separator = hostUri.lastIndexOf(":");

  return separator === -1 ? hostUri : hostUri.slice(0, separator);
}

function resolveBaseUrl() {
  const configured = process.env.EXPO_PUBLIC_API_URL;

  if (configured) {
    return stripTrailingSlashes(configured);
  }

  const host = devServerHost();

  // The Android emulator reaches the host machine through 10.0.2.2, never
  // through its own localhost.
  if (Platform.OS === "android" && (!host || host === "localhost" || host === "127.0.0.1")) {
    return `http://10.0.2.2:${DEFAULT_PORT}`;
  }

  if (host && host !== "localhost" && host !== "127.0.0.1") {
    return `http://${host}:${DEFAULT_PORT}`;
  }

  return `http://localhost:${DEFAULT_PORT}`;
}

/**
 * Base URL of the Going API (going-backend-api). Override it with
 * `EXPO_PUBLIC_API_URL` in `.env` — the dev fallback points at port 4000 on the
 * machine running the Metro server.
 */
export const API_BASE_URL = resolveBaseUrl();

/**
 * Web-safe default. Metro resolves `venue-map.native.tsx` on device and
 * `venue-map.web.tsx` on web, so the native maps module never enters a web
 * bundle through this extensionless import.
 */
export { default } from "./venue-map-fallback";

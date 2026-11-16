/**
 * Minimal JWT payload reader. It does **not** verify the signature — the
 * backend is the only authority on whether a token is valid. This exists so the
 * app can see when the token expires and avoid rendering a signed-in UI on a
 * dead session.
 */

const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export type JwtClaims = {
  sub: string;
  email: string;
  /** Expiry, in seconds since the epoch. */
  exp: number;
};

function base64UrlToBytes(value: string): Uint8Array {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;

  for (const char of base64) {
    if (char === "=") {
      break;
    }

    const index = BASE64_ALPHABET.indexOf(char);

    if (index === -1) {
      throw new Error("Invalid base64url input");
    }

    buffer = (buffer << 6) | index;
    bits += 6;

    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }

  return Uint8Array.from(bytes);
}

/** Hermes has no TextDecoder, so UTF-8 is decoded by hand. */
function utf8Decode(bytes: Uint8Array): string {
  let out = "";

  for (let i = 0; i < bytes.length; ) {
    const byte = bytes[i++];

    if (byte < 0x80) {
      out += String.fromCharCode(byte);
    } else if (byte < 0xe0) {
      out += String.fromCharCode(((byte & 0x1f) << 6) | (bytes[i++] & 0x3f));
    } else if (byte < 0xf0) {
      out += String.fromCharCode(
        ((byte & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f),
      );
    } else {
      const codePoint =
        ((byte & 0x07) << 18) |
        ((bytes[i++] & 0x3f) << 12) |
        ((bytes[i++] & 0x3f) << 6) |
        (bytes[i++] & 0x3f);

      out += String.fromCodePoint(codePoint);
    }
  }

  return out;
}

export function decodeJwtClaims(token: string): JwtClaims | null {
  const parts = token.split(".");

  if (parts.length !== 3) {
    return null;
  }

  try {
    const payload = JSON.parse(utf8Decode(base64UrlToBytes(parts[1])));

    if (typeof payload?.sub !== "string" || typeof payload?.exp !== "number") {
      return null;
    }

    return {
      sub: payload.sub,
      email: typeof payload.email === "string" ? payload.email : "",
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

/** Milliseconds since the epoch, or `null` when the token cannot be read. */
export function readExpiry(token: string): number | null {
  const claims = decodeJwtClaims(token);

  return claims ? claims.exp * 1000 : null;
}

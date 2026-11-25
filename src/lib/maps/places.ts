import { Linking } from "react-native";

/**
 * Google Places helpers for the venue picker. The key is public by design —
 * restrict it in Google Cloud to the APIs and app identifiers this app uses.
 */
const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

export const hasGoogleMapsKey = Boolean(apiKey);

export type VenueSelection = {
 name: string;
 address: string;
 city: string;
 state?: string;
 country: string;
 latitude?: number;
 longitude?: number;
 placeId?: string;
};

export type PlaceSuggestion = VenueSelection & {
 id: string;
};

type AddressComponent = {
 longName?: string;
 shortName?: string;
 types?: string[];
};

type GooglePlace = {
 id?: string;
 displayName?: { text?: string };
 formattedAddress?: string;
 location?: { latitude?: number; longitude?: number };
 addressComponents?: AddressComponent[];
};

type SearchTextResponse = {
 places?: GooglePlace[];
};

type LegacyPlace = {
 place_id?: string;
 name?: string;
 formatted_address?: string;
 geometry?: { location?: { lat?: number; lng?: number } };
};

type LegacySearchResponse = {
 status?: string;
 error_message?: string;
 results?: LegacyPlace[];
};

const FIELD_MASK = [
 "places.id",
 "places.displayName",
 "places.formattedAddress",
 "places.location",
 "places.addressComponents",
].join(",");

function addressPart(
 components: AddressComponent[] | undefined,
 types: string[],
): string {
 const match = components?.find((component) =>
  component.types?.some((type) => types.includes(type)),
 );

 return match?.longName ?? "";
}

function addressFallbacks(address: string) {
 const parts = address.split(",").map((part) => part.trim()).filter(Boolean);

 return {
  city: parts.length > 1 ? (parts.at(-2) as string) : (parts[0] ?? ""),
  country: parts.at(-1) ?? "",
 };
}

function toSuggestion(place: GooglePlace): PlaceSuggestion | null {
 const name = place.displayName?.text?.trim();
 const address = place.formattedAddress?.trim();

 if (!name || !address) {
  return null;
 }

 const state = addressPart(place.addressComponents, ["administrativeAreaLevel1"]);
 const city =
  addressPart(place.addressComponents, [
   "locality",
   "postalTown",
   "administrativeAreaLevel3",
   "administrativeAreaLevel2",
  ]) ||
  state ||
  addressFallbacks(address).city;
 const country =
  addressPart(place.addressComponents, ["country"]) || addressFallbacks(address).country;

 return {
  id: place.id ?? `${name}-${address}`,
  name,
  address,
  city,
  state: state || undefined,
  country,
  latitude: place.location?.latitude,
  longitude: place.location?.longitude,
  placeId: place.id,
 };
}

function toLegacySuggestion(place: LegacyPlace): PlaceSuggestion | null {
 const name = place.name?.trim();
 const address = place.formatted_address?.trim();

 if (!name || !address) {
  return null;
 }

 const fallbacks = addressFallbacks(address);

 return {
  id: place.place_id ?? `${name}-${address}`,
  name,
  address,
  city: fallbacks.city,
  country: fallbacks.country,
  latitude: place.geometry?.location?.lat,
  longitude: place.geometry?.location?.lng,
  placeId: place.place_id,
 };
}

async function searchNewPlaces(
 query: string,
 signal?: AbortSignal,
): Promise<PlaceSuggestion[]> {
 const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
  method: "POST",
  signal,
  headers: {
   "Content-Type": "application/json",
   "X-Goog-Api-Key": apiKey as string,
   "X-Goog-FieldMask": FIELD_MASK,
  },
  body: JSON.stringify({ textQuery: query, maxResultCount: 5 }),
 });

 if (!response.ok) {
  throw new Error(`Places API (New) failed (${response.status}).`);
 }

 const payload = (await response.json()) as SearchTextResponse;

 return (payload.places ?? [])
  .map(toSuggestion)
  .filter((place): place is PlaceSuggestion => place !== null);
}

async function searchLegacyPlaces(
 query: string,
 signal?: AbortSignal,
): Promise<PlaceSuggestion[]> {
 const url =
  `https://maps.googleapis.com/maps/api/place/textsearch/json` +
  `?query=${encodeURIComponent(query)}&key=${encodeURIComponent(apiKey as string)}`;

 const response = await fetch(url, { signal });

 if (!response.ok) {
  throw new Error(`Places API failed (${response.status}).`);
 }

 const payload = (await response.json()) as LegacySearchResponse;

 if (payload.status && payload.status !== "OK" && payload.status !== "ZERO_RESULTS") {
  throw new Error(
   payload.error_message
    ? `Google Places: ${payload.error_message}`
    : `Google Places: ${payload.status}`,
  );
 }

 return (payload.results ?? [])
  .map(toLegacySuggestion)
  .filter((place): place is PlaceSuggestion => place !== null);
}

export async function searchPlaces(
 query: string,
 signal?: AbortSignal,
): Promise<PlaceSuggestion[]> {
 const term = query.trim();

 if (!apiKey || term.length < 3) {
  return [];
 }

 try {
  const places = await searchNewPlaces(term, signal);

  if (places.length > 0) {
   return places;
  }
 } catch (error) {
  if (signal?.aborted) {
   throw error;
  }
  // Some keys only have the legacy Places API enabled.
 }

 return searchLegacyPlaces(term, signal);
}

export function hasCoordinates(venue: VenueSelection | null): boolean {
 return (
  typeof venue?.latitude === "number" &&
  typeof venue?.longitude === "number" &&
  Number.isFinite(venue.latitude) &&
  Number.isFinite(venue.longitude)
 );
}

/** Static map fallback for the web, where react-native-maps has no renderer. */
export function staticMapUrl(venue: VenueSelection | null): string | null {
 if (!apiKey || !hasCoordinates(venue) || !venue) {
  return null;
 }

 const center = `${venue.latitude},${venue.longitude}`;
 const marker = `markers=color:0xff775d%7C${center}`;

 return (
  `https://maps.googleapis.com/maps/api/staticmap?center=${center}` +
  `&zoom=15&size=640x260&scale=2&${marker}&key=${encodeURIComponent(apiKey)}`
 );
}

export function googleMapsUrl(venue: VenueSelection): string {
 const query = [venue.name, venue.address, venue.city, venue.country]
  .filter(Boolean)
  .join(", ");

 const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

 return venue.placeId
  ? `${url}&query_place_id=${encodeURIComponent(venue.placeId)}`
  : url;
}

export function openInGoogleMaps(venue: VenueSelection): void {
 void Linking.openURL(googleMapsUrl(venue));
}

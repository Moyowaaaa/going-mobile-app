import type { Event, EventCategory } from "@/lib/api";

/**
 * Display copy and formatting for API events. The API returns enum values
 * (`MUSIC`, `VIRTUAL`) and ISO timestamps; screens should render through these
 * helpers so the two stay in step.
 */

const CATEGORY_LABELS: Record<EventCategory, string> = {
  MUSIC: "Music",
  TECHNOLOGY: "Technology",
  BUSINESS: "Business",
  EDUCATION: "Education",
  SPORTS: "Sports",
  FOOD: "Food & drink",
  ARTS: "Arts & culture",
  FASHION: "Fashion",
  RELIGION: "Religion",
  ENTERTAINMENT: "Entertainment",
  OTHER: "Other",
};

/**
 * Artwork colour per category, used when an event has no `accentColor`. Every
 * value is a key of `eventPalettes`, so the drawn art keeps its contrast.
 */
const CATEGORY_ACCENTS: Record<EventCategory, string> = {
  MUSIC: "#2a3070",
  TECHNOLOGY: "#8f8cf5",
  BUSINESS: "#7f9eaf",
  EDUCATION: "#55b8a3",
  SPORTS: "#d76e4d",
  FOOD: "#d7a36c",
  ARTS: "#bdc7bb",
  FASHION: "#e878b5",
  RELIGION: "#f4b942",
  ENTERTAINMENT: "#e19a4c",
  OTHER: "#ff775d",
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function eventCategoryLabel(category: EventCategory | undefined): string {
  return category ? (CATEGORY_LABELS[category] ?? "Event") : "Event";
}

export function eventAccent(event: Pick<Event, "accentColor" | "categories">): string {
  return event.accentColor ?? CATEGORY_ACCENTS[event.categories[0]] ?? "#ff775d";
}

function parse(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

/** `Sat, Jun 14` — dates are rendered in the device's local time. */
export function formatEventDate(value: string | null | undefined): string {
  const date = parse(value);

  if (!date) {
    return "Date to be announced";
  }

  return `${WEEKDAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

/** `7:00 PM`, or an empty string when the timestamp is unusable. */
export function formatEventTime(value: string | null | undefined): string {
  const date = parse(value);

  if (!date) {
    return "";
  }

  const hours = date.getHours();
  const minutes = date.getMinutes().toString().padStart(2, "0");
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;

  return `${hour12}:${minutes} ${hours >= 12 ? "PM" : "AM"}`;
}

/** `Sat, Jun 14 · 7:00 PM`, dropping whichever half is missing. */
export function formatEventDateTime(value: string | null | undefined): string {
  return [formatEventDate(value), formatEventTime(value)].filter(Boolean).join(" · ");
}

/** `Sat, Jun 14 · 7:00 PM – 10:00 PM`, or `... – Sun, Jun 15 ...`. */
export function formatEventRange(
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  const begin = parse(start);
  const finish = parse(end);

  if (!begin) {
    return formatEventDateTime(start);
  }

  if (!finish) {
    return formatEventDateTime(start);
  }

  const sameDay = begin.toDateString() === finish.toDateString();

  return sameDay
    ? `${formatEventDateTime(start)} – ${formatEventTime(end)}`
    : `${formatEventDateTime(start)} – ${formatEventDateTime(end)}`;
}

/** API prices are minor units (kobo); `Intl` expects major units. */
export function formatMoney(minorUnits: number, currency = "NGN"): string {
  const amount = minorUnits / 100;

  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

/**
 * Where the event happens. The list endpoint only exposes `locationType`, not
 * the venue name, so a physical event cannot show a street address here.
 */
export function eventLocationLabel(event: Pick<Event, "locationType">): string {
  return event.locationType === "VIRTUAL" ? "Online" : "In person";
}

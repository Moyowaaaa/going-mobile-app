/**
 * Wire types for the Going API (going-backend-api). These mirror the Prisma
 * models and the Nest DTOs; enum values are the strings the API actually
 * serialises.
 */

export type UserRole = "USER" | "ADMIN";

export type EventStatus = "DRAFT" | "PUBLISHED" | "CANCELLED" | "COMPLETED";

export type EventType = "VIRTUAL" | "PHYSICAL";

export type EventCategory =
  | "MUSIC"
  | "TECHNOLOGY"
  | "BUSINESS"
  | "EDUCATION"
  | "SPORTS"
  | "FOOD"
  | "ARTS"
  | "FASHION"
  | "RELIGION"
  | "ENTERTAINMENT"
  | "OTHER";

export type TicketTypeStatus = "DRAFT" | "PUBLISHED";

export type IssuedTicketStatus = "VALID" | "USED" | "CANCELLED" | "REFUNDED";

export type OrderStatus = "PENDING" | "PAID" | "EXPIRED" | "CANCELLED" | "REFUNDED";

export type PaymentStatus = "PENDING" | "SUCCESSFUL" | "FAILED" | "CANCELLED" | "REFUNDED";

export type PaymentProvider = "FLUTTERWAVE" | "PAYSTACK";

/** ISO-8601 timestamp, e.g. `2026-11-16T09:30:00.000Z`. */
export type IsoDate = string;

/** Money is always in minor units (kobo for NGN). */
export type MinorUnits = number;

// ---------------------------------------------------------------------------
// Pagination
// ---------------------------------------------------------------------------

export type PaginationMeta = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

export type Paginated<T> = {
  data: T[];
  meta: PaginationMeta;
};

export type PaginationParams = {
  /** 1-based. Defaults to 1. */
  page?: number;
  /** 1 to 100. Defaults to 20. */
  limit?: number;
};

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export type PublicUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isEmailVerified: boolean;
};

export type RegisteredUser = PublicUser & {
  createdAt: IsoDate;
};

export type LoginResponse = {
  message: string;
  accessToken: string;
  tokenType: string;
  /** Access token lifetime in seconds: 900. */
  expiresIn: number;
  /** Opaque 30-day token, rotated on every refresh. */
  refreshToken: string;
  user: PublicUser;
};

/** `POST /auth/refresh` response: a rotated pair with no message field. */
export type TokenPair = Omit<LoginResponse, "message">;

/** `GET /auth/me` returns only what is inside the token. */
export type Profile = {
  id: string;
  email: string;
};

export type LoginInput = {
  email: string;
  password: string;
};

export type RegisterInput = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
};

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export type EventImage = {
  id: string;
  eventId: string;
  url: string;
  position: number;
  createdAt: IsoDate;
};

export type Event = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  accentColor: string | null;
  /** The API serialises this field capitalised. */
  CoverImage: string | null;
  /** Gallery images in display order; the cover is a separate field. */
  images: EventImage[];
  startDate: IsoDate;
  endDate: IsoDate;
  status: EventStatus;
  organizerId: string;
  locationType: EventType;
  venueId: string | null;
  categories: EventCategory[];
  createdAt: IsoDate;
  updatedAt: IsoDate;
};

export type ListEventsParams = PaginationParams & {
  /** Case-insensitive substring matched against the title. */
  q?: string;
  /** Replaces `q` when present. Unknown values answer 400. */
  category?: EventCategory;
};

/** The API rejects more than this many categories on one event. */
export const MAX_EVENT_CATEGORIES = 5;

/** Venue to create alongside an event; send this or `venueId`, never both. */
export type VenueInput = {
  /** 3 to 100 characters. */
  name: string;
  address: string;
  city: string;
  state?: string;
  country: string;
  capacity?: number;
  latitude?: number;
  longitude?: number;
};

export type CreateEventInput = {
  /** 3 to 100 characters. A slug is generated from it and the start date. */
  title: string;
  /** Required, 20 to 5000 characters. */
  description: string;
  startDate: IsoDate;
  endDate: IsoDate;
  /** At most `MAX_EVENT_CATEGORIES`. Omit it and the event is filed under OTHER. */
  categories?: EventCategory[];
  locationType?: EventType;
  accentColor?: string;
  /** Absolute URL. */
  coverImage?: string;
  venueId?: string;
  /** Nested venue; the server creates and links it with the event. */
  venueInput?: { venue: VenueInput };
  /** IANA name. Validated, then discarded — it is not stored. */
  timezone?: string;
};

/**
 * `PUT /events/:id` accepts a partial body: omitted fields keep their value in
 * Prisma. Categories are never touched by this route.
 */
export type UpdateEventInput = Partial<CreateEventInput>;

// ---------------------------------------------------------------------------
// Ticket types
// ---------------------------------------------------------------------------

export type TicketType = {
  id: string;
  name: string;
  description: string | null;
  price: MinorUnits;
  currency: string;
  quantity: number;
  sold: number;
  reserved: number;
  salesStart: IsoDate | null;
  salesEnd: IsoDate | null;
  eventId: string;
  status: TicketTypeStatus;
  createdAt: IsoDate;
  updatedAt: IsoDate;
};

export type CreateTicketTypeInput = {
  name: string;
  description?: string;
  price: MinorUnits;
  currency?: string;
  quantity: number;
  salesStart?: IsoDate;
  salesEnd?: IsoDate;
};

/** `PATCH` is a true partial update: omitted fields keep their value. */
export type UpdateTicketTypeInput = Partial<CreateTicketTypeInput>;

// ---------------------------------------------------------------------------
// Orders and payments
// ---------------------------------------------------------------------------

export type OrderItem = {
  id: string;
  orderId: string;
  ticketTypeId: string;
  quantity: number;
  unitPrice: MinorUnits;
  subtotal: MinorUnits;
  createdAt: IsoDate;
};

export type Payment = {
  id: string;
  orderId: string;
  provider: PaymentProvider;
  providerReference: string;
  status: PaymentStatus;
  amount: MinorUnits;
  currency: string;
  paidAt: IsoDate | null;
};

export type Order = {
  id: string;
  reference: string;
  userId: string;
  status: OrderStatus;
  total: MinorUnits;
  currency: string;
  /** Reservations lapse after 15 minutes; held quantities are then released. */
  expiresAt: IsoDate;
  items: OrderItem[];
  createdAt: IsoDate;
  updatedAt: IsoDate;
};

export type ListOrdersParams = PaginationParams & {
  /** Case-insensitive match against the order reference. */
  q?: string;
  status?: OrderStatus;
};

export type CreateOrderInput = {
  items: { ticketTypeId: string; quantity: number }[];
};

/** `POST /orders/:id/pay`: hosted checkout details from the provider. */
export type PaymentInit = {
  paymentId: string;
  reference: string;
  checkoutUrl: string;
  amount: MinorUnits;
  currency: string;
  orderExpiresAt: IsoDate;
};

// ---------------------------------------------------------------------------
// Issued tickets
// ---------------------------------------------------------------------------

export type IssuedTicket = {
  id: string;
  orderItemId: string;
  ticketNumber: string;
  qrToken: string;
  status: IssuedTicketStatus;
  attendeeName: string | null;
  attendeeEmail: string | null;
  usedAt: IsoDate | null;
  createdAt: IsoDate;
};

/** `GET /my-tickets`: the ticket plus its order, type and event summary. */
export type MyTicket = IssuedTicket & {
  orderItem: {
    id: string;
    orderId: string;
    ticketTypeId: string;
    quantity: number;
    unitPrice: MinorUnits;
    subtotal: MinorUnits;
    createdAt: IsoDate;
    ticketType: {
      id: string;
      name: string;
      event: {
        id: string;
        title: string;
        slug: string;
        startDate: IsoDate;
        endDate: IsoDate;
        status: EventStatus;
        venue: { name: string; address: string } | null;
      };
    };
    order: {
      id: string;
      reference: string;
      status: OrderStatus;
      currency: string;
    };
  };
};

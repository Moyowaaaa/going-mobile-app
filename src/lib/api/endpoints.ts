import { request } from "./client";
import type {
 CreateEventInput,
 CreateOrderInput,
 CreateTicketTypeInput,
 Event,
 EventCategory,
 EventImage,
 ListEventsParams,
 ListOrdersParams,
 LoginInput,
 LoginResponse,
 MyTicket,
 Order,
 Paginated,
 PaginationParams,
 PaymentInit,
 Profile,
 RegisterInput,
 RegisteredUser,
 TicketType,
 TokenPair,
 UpdateEventInput,
 UpdateTicketTypeInput,
} from "./types";

/**
 * Thin, typed wrappers over the Going API routes. Response envelopes are
 * already unwrapped by `request`.
 */

export const authApi = {
 login: (input: LoginInput) =>
 request<LoginResponse>("/auth/login", { method: "POST", body: input, auth: "none" }),

 register: (input: RegisterInput) =>
 request<RegisteredUser>("/auth/register", { method: "POST", body: input, auth: "none" }),

 me: (signal?: AbortSignal) =>
 request<Profile>("/auth/me", { auth: "required", signal }),

 /** Rotate the stored refresh token before the access token expires. */
 refresh: (refreshToken: string) =>
 request<TokenPair>("/auth/refresh", {
 method: "POST",
 body: { refreshToken },
 auth: "none",
 }),

 /** Best-effort revocation; the local session is cleared either way. */
 logout: (refreshToken?: string) =>
 request<{ message: string }>("/auth/logout", {
 method: "POST",
 body: refreshToken ? { refreshToken } : undefined,
 auth: "required",
 suppressUnauthorized: true,
 timeoutMs: 5_000,
 }),
};

/** One image picked with expo-image-picker (web exposes a real `file`). */
export type UploadImage = {
 uri: string;
 name?: string | null;
 mimeType?: string | null;
 file?: File;
};

function appendImage(form: FormData, field: string, image: UploadImage, fallback: string) {
 const name =
  image.name ||
  (image.file && "name" in image.file && typeof image.file.name === "string"
   ? image.file.name
   : fallback);
 const extension = name.split(".").pop()?.toLowerCase();
 const mimeType =
  image.mimeType ||
  (extension === "jpg" || extension === "jpeg"
   ? "image/jpeg"
   : extension === "png"
     ? "image/png"
     : extension === "webp"
       ? "image/webp"
       : "image/jpeg");

 if (image.file && typeof image.file.arrayBuffer === "function") {
  form.append(field, image.file, name);
  return;
 }

 // React Native's FormData accepts a file descriptor object here.
 form.append(field, { uri: image.uri, name, type: mimeType } as unknown as Blob);
}

export const eventsApi = {
 list: (params: ListEventsParams = {}, signal?: AbortSignal) =>
 request<Paginated<Event>>("/events", { query: params, signal }),

 mine: (params: PaginationParams = {}, signal?: AbortSignal) =>
 request<Paginated<Event>>("/events/mine", { query: params, auth: "required", signal }),

 bySlug: (slug: string, signal?: AbortSignal) =>
 request<Event>(`/events/${encodeURIComponent(slug)}`, { signal }),

 create: (input: CreateEventInput) =>
 request<Event>("/events", { method: "POST", body: input, auth: "required" }),

 uploadCover: (id: string, image: UploadImage) => {
 const form = new FormData();
 appendImage(form, "cover", image, "cover.jpg");

 return request<Event>(`/events/${encodeURIComponent(id)}/cover`, {
  method: "POST",
  body: form,
  auth: "required",
  timeoutMs: 30_000,
 });
 },

 uploadImages: (id: string, images: UploadImage[]) => {
 const form = new FormData();
 images.forEach((image, index) =>
  appendImage(form, "images", image, `photo-${index + 1}.jpg`),
 );

 return request<EventImage[]>(`/events/${encodeURIComponent(id)}/images`, {
  method: "POST",
  body: form,
  auth: "required",
  timeoutMs: 60_000,
 });
 },

 reorderImages: (id: string, imageIds: string[]) =>
 request<EventImage[]>(`/events/${encodeURIComponent(id)}/images/order`, {
  method: "PUT",
  body: { imageIds },
  auth: "required",
 }),

 removeImage: (id: string, imageId: string) =>
 request<string>(`/events/${encodeURIComponent(id)}/images/${encodeURIComponent(imageId)}`, {
  method: "DELETE",
  auth: "required",
 }),

 update: (id: string, input: UpdateEventInput) =>
 request<Event>(`/events/${encodeURIComponent(id)}`, {
  method: "PUT",
  body: input,
  auth: "required",
 }),

 publish: (id: string) =>
 request<Event>(`/events/${encodeURIComponent(id)}/publish`, {
  method: "POST",
  auth: "required",
 }),

 remove: (id: string) =>
 request<string>(`/events/${encodeURIComponent(id)}`, {
  method: "DELETE",
  auth: "required",
 }),
};

export const ticketsApi = {
 /** Issued tickets (with event and order details) for the signed-in buyer. */
 mine: (signal?: AbortSignal) =>
 request<MyTicket[]>("/my-tickets", { auth: "required", signal }),

 listForEvent: (eventId: string, params: PaginationParams = {}, signal?: AbortSignal) =>
 request<Paginated<TicketType>>(`/events/${encodeURIComponent(eventId)}/tickets`, {
  query: params,
  signal,
 }),

 getForEvent: (eventId: string, ticketId: string, signal?: AbortSignal) =>
 request<TicketType>(
  `/events/${encodeURIComponent(eventId)}/tickets/${encodeURIComponent(ticketId)}`,
  { signal },
 ),

 get: (ticketId: string, signal?: AbortSignal) =>
 request<TicketType>(`/tickets/${encodeURIComponent(ticketId)}`, { signal }),

 create: (eventId: string, input: CreateTicketTypeInput) =>
 request<TicketType>(`/events/${encodeURIComponent(eventId)}/tickets`, {
  method: "POST",
  body: input,
  auth: "required",
 }),

 update: (eventId: string, ticketId: string, input: UpdateTicketTypeInput) =>
 request<TicketType>(
  `/events/${encodeURIComponent(eventId)}/tickets/${encodeURIComponent(ticketId)}`,
  { method: "PATCH", body: input, auth: "required" },
 ),

 publish: (eventId: string, ticketId: string) =>
 request<TicketType>(
  `/events/${encodeURIComponent(eventId)}/tickets/${encodeURIComponent(ticketId)}/publish`,
  { method: "POST", auth: "required" },
 ),

 remove: (eventId: string, ticketId: string) =>
 request<string>(
  `/events/${encodeURIComponent(eventId)}/tickets/${encodeURIComponent(ticketId)}`,
  { method: "DELETE", auth: "required" },
 ),
};

export const ordersApi = {
 list: (params: ListOrdersParams = {}, signal?: AbortSignal) =>
 request<Paginated<Order>>("/orders", { query: params, auth: "required", signal }),

 get: (id: string, signal?: AbortSignal) =>
 request<Order>(`/orders/${encodeURIComponent(id)}`, { auth: "required", signal }),

 create: (input: CreateOrderInput) =>
 request<Order>("/orders", { method: "POST", body: input, auth: "required" }),

 cancel: (id: string) =>
 request<{ message: string }>(`/orders/${encodeURIComponent(id)}/cancel`, {
  method: "POST",
  auth: "required",
 }),
};

export const paymentsApi = {
 /** Returns the provider-hosted checkout URL for a PENDING order. */
 initialize: (orderId: string, returnUrl?: string) =>
 request<PaymentInit>(`/orders/${encodeURIComponent(orderId)}/pay`, {
  method: "POST",
  body: returnUrl ? { returnUrl } : undefined,
  auth: "required",
 }),
};

export const categoriesApi = {
 list: (signal?: AbortSignal) =>
 request<EventCategory[]>("/event-category/categories", { signal }),
};

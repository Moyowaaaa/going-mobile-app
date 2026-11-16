import { request } from "./client";
import type {
  CreateEventInput,
  CreateOrderInput,
  CreateTicketTypeInput,
  Event,
  EventCategory,
  ListEventsParams,
  ListOrdersParams,
  LoginInput,
  LoginResponse,
  Order,
  Paginated,
  PaginationParams,
  Profile,
  RegisterInput,
  RegisteredUser,
  TicketType,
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
};

export const eventsApi = {
  list: (params: ListEventsParams = {}, signal?: AbortSignal) =>
    request<Paginated<Event>>("/events", { query: params, signal }),

  mine: (params: PaginationParams = {}, signal?: AbortSignal) =>
    request<Paginated<Event>>("/events/mine", { query: params, auth: "required", signal }),

  bySlug: (slug: string, signal?: AbortSignal) =>
    request<Event>(`/events/${encodeURIComponent(slug)}`, { signal }),

  create: (input: CreateEventInput) =>
    request<Event>("/events", { method: "POST", body: input, auth: "required" }),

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
};

export const categoriesApi = {
  list: (signal?: AbortSignal) =>
    request<EventCategory[]>("/event-category/categories", { signal }),
};

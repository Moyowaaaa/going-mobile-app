import type { ListEventsParams, ListOrdersParams } from "./types";

/**
 * Query key factory. Every key starts with the domain so one `invalidateQueries`
 * call can refresh a whole area after a mutation.
 */
export const queryKeys = {
  auth: {
    all: ["auth"] as const,
    me: () => [...queryKeys.auth.all, "me"] as const,
  },

  events: {
    all: ["events"] as const,
    lists: () => [...queryKeys.events.all, "list"] as const,
    list: (params: ListEventsParams) =>
      [...queryKeys.events.lists(), params] as const,
    mine: (params: object) => [...queryKeys.events.all, "mine", params] as const,
    detail: (slug: string) => [...queryKeys.events.all, "detail", slug] as const,
  },

  tickets: {
    all: ["tickets"] as const,
    /** Issued tickets belonging to the signed-in buyer. */
    mine: () => [...queryKeys.tickets.all, "mine"] as const,
    /** Ticket types belonging to one event. */
    forEvent: (eventId: string) =>
      [...queryKeys.tickets.all, "event", eventId] as const,
    forEventList: (eventId: string, params: object) =>
      [...queryKeys.tickets.forEvent(eventId), params] as const,
    detail: (eventId: string, ticketId: string) =>
      [...queryKeys.tickets.forEvent(eventId), "detail", ticketId] as const,
  },

  orders: {
    all: ["orders"] as const,
    list: (params: ListOrdersParams) => [...queryKeys.orders.all, "list", params] as const,
    detail: (id: string) => [...queryKeys.orders.all, "detail", id] as const,
  },

  categories: {
    all: ["event-categories"] as const,
  },
};

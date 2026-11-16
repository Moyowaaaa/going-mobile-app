import { useQuery } from "@tanstack/react-query";

import { queryKeys, ticketsApi } from "@/lib/api";

/**
 * Ticket types for one event. Anonymous callers only ever get PUBLISHED ones;
 * the organizer also sees drafts.
 */
export function useEventTickets(eventId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.tickets.forEvent(eventId ?? ""),
    queryFn: ({ signal }) => ticketsApi.listForEvent(eventId as string, {}, signal),
    enabled: Boolean(eventId),
    select: (page) =>
      [...page.data].sort((a, b) => a.price - b.price),
  });
}

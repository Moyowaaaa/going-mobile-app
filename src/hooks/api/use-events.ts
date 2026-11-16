import { useQuery } from "@tanstack/react-query";

import { eventsApi, queryKeys } from "@/lib/api";
import type { ListEventsParams, PaginationParams } from "@/lib/api";

/** Public event feed. A signed-in organizer also sees their own drafts. */
export function useEvents(params: ListEventsParams = {}) {
  return useQuery({
    queryKey: queryKeys.events.list(params),
    queryFn: ({ signal }) => eventsApi.list(params, signal),
  });
}

/** Every event the signed-in user organizes, drafts included. */
export function useMyEvents(params: PaginationParams = {}) {
  return useQuery({
    queryKey: queryKeys.events.mine(params),
    queryFn: ({ signal }) => eventsApi.mine(params, signal),
  });
}

export function useEvent(slug: string | undefined) {
  return useQuery({
    queryKey: queryKeys.events.detail(slug ?? ""),
    queryFn: ({ signal }) => eventsApi.bySlug(slug as string, signal),
    enabled: Boolean(slug),
  });
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { eventsApi, queryKeys, ticketsApi } from "@/lib/api";
import type {
 CreateEventInput,
 CreateTicketTypeInput,
 ListEventsParams,
 PaginationParams,
 UpdateEventInput,
 UploadImage,
} from "@/lib/api";

/** Public event feed. A signed-in organizer also sees their own drafts. */
export function useEvents(params: ListEventsParams = {}, enabled = true) {
 return useQuery({
 queryKey: queryKeys.events.list(params),
 queryFn: ({ signal }) => eventsApi.list(params, signal),
 enabled,
 });
}

/** Every event the signed-in user organizes, drafts included. */
export function useMyEvents(params: PaginationParams = {}, enabled = true) {
 return useQuery({
 queryKey: queryKeys.events.mine(params),
 queryFn: ({ signal }) => eventsApi.mine(params, signal),
 enabled,
 });
}

export function useEvent(slug: string | undefined) {
 return useQuery({
 queryKey: queryKeys.events.detail(slug ?? ""),
 queryFn: ({ signal }) => eventsApi.bySlug(slug as string, signal),
 enabled: Boolean(slug),
 });
}

/** Organizer mutations. All invalidate the same coarse keys so lists, detail
 * and the organizer's own events stay in step. */

export function useCreateEvent() {
 const client = useQueryClient();

 return useMutation({
 mutationFn: (input: CreateEventInput) => eventsApi.create(input),
 onSuccess: (event) => {
 client.setQueryData(queryKeys.events.detail(event.slug), event);
 client.invalidateQueries({ queryKey: queryKeys.events.lists() });
 client.invalidateQueries({ queryKey: [...queryKeys.events.all, "mine"] });
 },
 });
}

/** Applied after create because the backend only stores accentColor on PUT. */
export function useUpdateEvent() {
 const client = useQueryClient();

 return useMutation({
 mutationFn: ({ id, input }: { id: string; input: UpdateEventInput }) =>
 eventsApi.update(id, input),
 onSuccess: (event) => {
 client.setQueryData(queryKeys.events.detail(event.slug), event);
 client.invalidateQueries({ queryKey: queryKeys.events.all });
 },
 });
}

export function useUploadCover() {
 const client = useQueryClient();

 return useMutation({
 mutationFn: ({ id, image }: { id: string; image: UploadImage }) =>
 eventsApi.uploadCover(id, image),
 onSuccess: (event) => {
 client.setQueryData(queryKeys.events.detail(event.slug), event);
 client.invalidateQueries({ queryKey: queryKeys.events.all });
 },
 });
}

export function useCreateTicketType() {
 const client = useQueryClient();

 return useMutation({
 mutationFn: ({
 eventId,
 input,
 }: {
 eventId: string;
 input: CreateTicketTypeInput;
 }) => ticketsApi.create(eventId, input),
 onSuccess: (_, { eventId }) => {
 client.invalidateQueries({ queryKey: queryKeys.tickets.forEvent(eventId) });
 },
 });
}

export function usePublishTicketType() {
 const client = useQueryClient();

 return useMutation({
 mutationFn: ({ eventId, ticketId }: { eventId: string; ticketId: string }) =>
 ticketsApi.publish(eventId, ticketId),
 onSuccess: (_, { eventId }) => {
 client.invalidateQueries({ queryKey: queryKeys.tickets.forEvent(eventId) });
 },
 });
}

export function usePublishEvent() {
 const client = useQueryClient();

 return useMutation({
 mutationFn: (id: string) => eventsApi.publish(id),
 onSuccess: (event) => {
 client.setQueryData(queryKeys.events.detail(event.slug), event);
 client.invalidateQueries({ queryKey: queryKeys.events.all });
 },
 });
}

/** Uploads additional event photos; the cover is a separate field. */
export function useUploadEventImages() {
 const client = useQueryClient();

 return useMutation({
 mutationFn: ({ eventId, images }: { eventId: string; images: UploadImage[] }) =>
 eventsApi.uploadImages(eventId, images),
 onSuccess: () => {
 client.invalidateQueries({ queryKey: queryKeys.events.all });
 },
 });
}

/** Removes one gallery photo from an event. */
export function useRemoveEventImage() {
 const client = useQueryClient();

 return useMutation({
 mutationFn: ({ eventId, imageId }: { eventId: string; imageId: string }) =>
 eventsApi.removeImage(eventId, imageId),
 onSuccess: () => {
 client.invalidateQueries({ queryKey: queryKeys.events.all });
 },
 });
}

/** Persists the gallery order after a photo is moved. */
export function useReorderEventImages() {
 const client = useQueryClient();

 return useMutation({
 mutationFn: ({ eventId, imageIds }: { eventId: string; imageIds: string[] }) =>
 eventsApi.reorderImages(eventId, imageIds),
 onSuccess: () => {
 client.invalidateQueries({ queryKey: queryKeys.events.all });
 },
 });
}

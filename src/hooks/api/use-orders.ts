import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ordersApi, queryKeys } from "@/lib/api";
import type { CreateOrderInput, ListOrdersParams } from "@/lib/api";

export function useOrders(params: ListOrdersParams = {}, enabled = true) {
  return useQuery({
    queryKey: queryKeys.orders.list(params),
    queryFn: ({ signal }) => ordersApi.list(params, signal),
    enabled,
  });
}

export function useOrder(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.orders.detail(id ?? ""),
    queryFn: ({ signal }) => ordersApi.get(id as string, signal),
    enabled: Boolean(id),
  });
}

/**
 * Reserves quantities and opens a PENDING order with a 15-minute expiry.
 * Availability on the event's ticket types changes, so those caches are
 * refreshed too.
 */
export function useCreateOrder() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateOrderInput) => ordersApi.create(input),
    onSuccess: (order) => {
      client.setQueryData(queryKeys.orders.detail(order.id), order);
      client.invalidateQueries({ queryKey: queryKeys.orders.all });
      client.invalidateQueries({ queryKey: queryKeys.tickets.all });
      client.invalidateQueries({ queryKey: queryKeys.tickets.mine() });
    },
  });
}

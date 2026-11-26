import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";

import { paymentsApi, queryKeys } from "@/lib/api";
import type { PaymentInit } from "@/lib/api";

/**
 * Starts a provider charge, then shows its hosted checkout. Ticket issuance
 * happens in a backend webhook, so the UI refetches orders and tickets when
 * the browser closes.
 */
function paymentReturnUrl() {
 if (typeof window !== "undefined" && window.location?.origin) {
  return `${window.location.origin}/payment/return`;
 }

 return "goingweb://payment/return";
}

export function useInitializePayment() {
  const client = useQueryClient();

  return useMutation<PaymentInit, Error, string>({
    mutationFn: async (orderId) => {
      const payment = await paymentsApi.initialize(orderId, paymentReturnUrl());
      await WebBrowser.openBrowserAsync(payment.checkoutUrl);

      return payment;
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: queryKeys.orders.all });
      void client.invalidateQueries({ queryKey: queryKeys.tickets.all });
    },
  });
}

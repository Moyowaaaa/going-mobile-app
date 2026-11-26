import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  LockKeyhole,
  Minus,
  Plus,
  Ticket,
  Trash2,
} from "lucide-react-native";
import { useColorScheme } from "nativewind";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getEventPalette } from "@/constants/event-colors";
import { DisplayFont } from "@/constants/theme";
import { useEvent } from "@/hooks/api/use-events";
import { useCreateOrder } from "@/hooks/api/use-orders";
import { useInitializePayment } from "@/hooks/api/use-payments";
import { useEventTickets } from "@/hooks/api/use-tickets";
import { ApiError, type Order } from "@/lib/api";
import { showAlert } from "@/lib/alert";
import {
  eventAccent,
  eventCategoryLabel,
  formatEventDateTime,
  formatMoney,
} from "@/lib/events/presentation";

function describeError(error: unknown) {
  if (error instanceof ApiError) {
    return error.messages.join("\n");
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Something went wrong. Please try again.";
}

function CartArt({ color }: { color: string }) {
  const palette = getEventPalette(color);

  return (
    <View
      style={{ backgroundColor: palette.background }}
      className="h-24 w-24 overflow-hidden rounded-2xl">
      <View
        style={{
          position: "absolute",
          right: "-15%",
          bottom: "-38%",
          width: "80%",
          height: "90%",
          borderRadius: 999,
          backgroundColor: palette.shapeOne,
          transform: [{ rotate: "-24deg" }],
        }}
      />
      <View
        style={{
          position: "absolute",
          left: "28%",
          bottom: "-56%",
          width: "42%",
          height: "90%",
          borderRadius: 999,
          backgroundColor: palette.shapeTwo,
          transform: [{ rotate: "-24deg" }],
        }}
      />
    </View>
  );
}

export default function CheckoutPage() {
  const { ticketTypeId, quantity, eventSlug } = useLocalSearchParams<{
    ticketTypeId?: string;
    quantity?: string;
    eventSlug?: string;
  }>();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const muted = isDark ? "#a9a9a3" : "#777773";
  const { width } = useWindowDimensions();
  const sideBySide = width >= 960;
  const [overrideQuantity, setOverrideQuantity] = useState<number | null>(null);
  const [removed, setRemoved] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const createOrder = useCreateOrder();
  const pay = useInitializePayment();
  const eventQuery = useEvent(eventSlug);
  const event = eventQuery.data;
  const ticketsQuery = useEventTickets(event?.id);
  const ticketTypes = ticketsQuery.data ?? [];
  const selected =
    ticketTypes.find((item) => item.id === ticketTypeId) ?? ticketTypes[0] ?? null;
  const available = selected
    ? Math.max(0, selected.quantity - selected.sold - selected.reserved)
    : 0;
  const parsedQuantity = Number(quantity);
  const wantedQuantity = Number.isInteger(parsedQuantity) && parsedQuantity > 0
    ? parsedQuantity
    : 1;
  const itemQuantity = Math.min(
    overrideQuantity ?? wantedQuantity,
    Math.max(available, 1),
  );
  const accent = event ? eventAccent(event) : "#ff775d";
  const subtotal = selected ? selected.price * itemQuantity : 0;
  const currency = selected?.currency ?? "NGN";
  const pending = createOrder.isPending || pay.isPending;

  async function continueToPayment() {
    if (!selected || !event || itemQuantity < 1 || pending) {
      return;
    }

    setPaymentError(null);

    try {
      // Prices and totals come from the database; the client only sends the
      // ticket type and the quantity to reserve.
      const order = await createOrder.mutateAsync({
        items: [{ ticketTypeId: selected.id, quantity: itemQuantity }],
      });
      setPlacedOrder(order);

      try {
        await pay.mutateAsync(order.id);
      } catch (error) {
        setPaymentError(describeError(error));
      }
    } catch (error) {
      showAlert("Could not reserve tickets", describeError(error));
    }
  }

  const line = selected && event && !removed ? (
    <View className="mt-8 overflow-hidden rounded-3xl border border-black/10 bg-white dark:border-white/10 dark:bg-[#151b2e]">
      <View className="flex-row gap-5 p-6">
        <CartArt color={accent} />
        <View className="min-w-0 flex-1">
          <Text className="text-[11px] font-extrabold uppercase tracking-[2px] text-[#ff775d]">
            {eventCategoryLabel(event.categories[0])}
          </Text>
          <Text
            style={{ fontFamily: DisplayFont }}
            className="mt-1 text-2xl font-bold tracking-[-0.8px] text-[#111111] dark:text-[#f5f2ec]">
            {event.title}
          </Text>
          <View className="mt-2 flex-row items-center gap-2">
            <CalendarDays size={16} color={muted} />
            <Text className="text-sm text-[#777773] dark:text-[#a9a9a3]">
              {formatEventDateTime(event.startDate)}
            </Text>
          </View>
          <View className="mt-5 flex-row items-center justify-between gap-4">
            <View className="flex-row items-center gap-3 rounded-full border border-black/10 p-1 dark:border-white/10">
              <Pressable
                onPress={() =>
                  setOverrideQuantity((current) =>
                    Math.max(1, (current ?? wantedQuantity) - 1),
                  )
                }
                accessibilityRole="button"
                accessibilityLabel="Decrease quantity"
                className="h-7 w-7 items-center justify-center rounded-full active:bg-black/5 dark:active:bg-white/10">
                <Minus size={14} color={isDark ? "#f5f2ec" : "#111111"} />
              </Pressable>
              <Text className="w-4 text-center text-sm font-bold text-[#111111] dark:text-[#f5f2ec]">
                {itemQuantity}
              </Text>
              <Pressable
                onPress={() =>
                  setOverrideQuantity((current) =>
                    Math.min(available, (current ?? wantedQuantity) + 1),
                  )
                }
                disabled={itemQuantity >= available}
                accessibilityRole="button"
                accessibilityLabel="Increase quantity"
                className="h-7 w-7 items-center justify-center rounded-full active:bg-black/5 dark:active:bg-white/10 disabled:opacity-40">
                <Plus size={14} color={isDark ? "#f5f2ec" : "#111111"} />
              </Pressable>
            </View>
            <Text className="font-bold text-[#111111] dark:text-[#f5f2ec]">
              {formatMoney(subtotal, currency)}
            </Text>
          </View>
        </View>
        <Pressable
          onPress={() => setRemoved(true)}
          accessibilityRole="button"
          accessibilityLabel="Remove item"
          className="h-9 w-9 items-center justify-center rounded-full active:bg-black/5 dark:active:bg-white/10">
          <Trash2 size={16} color="#999991" />
        </Pressable>
      </View>
      <View className="border-t border-black/5 px-6 py-4 dark:border-white/10">
        <Text className="text-xs text-[#999991] dark:text-[#a9a9a3]">
          {selected.name} · {available} available · Tickets are mobile-only
        </Text>
      </View>
    </View>
  ) : (
    <View className="mt-8 rounded-3xl border border-black/10 bg-white p-8 dark:border-white/10 dark:bg-[#151b2e]">
      <Text className="text-base text-[#777773] dark:text-[#a9a9a3]">
        Your cart is empty. Find an event to get tickets.
      </Text>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-[#f7f6f2] dark:bg-[#0b1020]">
      <ScrollView showsVerticalScrollIndicator={false}>
        <View className="flex-row items-center justify-between px-5 py-4">
          <Pressable
            onPress={() => router.push("/")}
            accessibilityRole="button"
            className="flex-row items-center gap-2.5 active:opacity-70">
            <View
              style={{ transform: [{ rotate: "-7deg" }] }}
              className="h-[34px] w-[34px] items-center justify-center rounded-[12px] bg-[#ff775d]">
              <View style={{ transform: [{ rotate: "7deg" }] }}>
                <Ticket size={19} color="#ffffff" />
              </View>
            </View>
            <Text
              style={{ fontFamily: DisplayFont }}
              className="text-2xl font-bold tracking-[-1.4px] text-[#111111] dark:text-[#f5f2ec]">
              going.
            </Text>
          </Pressable>
          <View className="flex-row items-center gap-2">
            <LockKeyhole size={16} color={muted} />
            <Text className="text-sm text-[#777773] dark:text-[#a9a9a3]">
              Secure checkout
            </Text>
          </View>
        </View>

        <View className="px-5 pb-16 pt-6">
          <Pressable
            onPress={() => router.push("/")}
            accessibilityRole="button"
            className="mb-8 flex-row items-center gap-2 self-start active:opacity-60">
            <ArrowLeft size={16} color={muted} />
            <Text className="text-sm font-medium text-[#777773] dark:text-[#a9a9a3]">
              Continue exploring
            </Text>
          </Pressable>

          {eventQuery.isError || ticketsQuery.isError ? (
  <View className="items-center gap-3 py-20">
   <Text className="text-base font-semibold text-[#111111] dark:text-[#f5f2ec]">
    We could not load this cart.
   </Text>
   <Text className="text-center text-sm text-[#777773]">
    The event or its tickets may no longer be available.
   </Text>
  </View>
 ) : Boolean(eventSlug && ticketTypeId) &&
 (eventQuery.isPending || ticketsQuery.isPending) ? (
            <View className="items-center gap-3 py-20">
              <ActivityIndicator color="#ff775d" />
              <Text className="text-sm text-[#777773]">Preparing your cart…</Text>
            </View>
          ) : (
            <View className={sideBySide ? "flex-row items-start gap-8" : "gap-8"}>
              <View className={sideBySide ? "flex-1" : ""}>
                <Text className="text-[11px] font-extrabold uppercase tracking-[2px] text-[#ff775d]">
                  Almost there
                </Text>
                <Text
                  style={{ fontFamily: DisplayFont }}
                  className="mt-2 text-5xl font-bold tracking-[-2px] text-[#111111] dark:text-[#f5f2ec]">
                  Your cart
                </Text>
                {line}
              </View>

              <View
                className={`rounded-3xl bg-[#162c67] p-7 ${sideBySide ? "w-[340px]" : ""}`}>
                <Text
                  style={{ fontFamily: DisplayFont }}
                  className="text-2xl font-bold tracking-[-0.8px] text-white">
                  Order summary
                </Text>
                <View className="mt-7 gap-4">
                  <View className="flex-row justify-between">
                    <Text className="text-sm text-white/65">
                      Tickets ({itemQuantity})
                    </Text>
                    <Text className="text-sm text-white/65">
                      {formatMoney(subtotal, currency)}
                    </Text>
                  </View>
                  <View className="border-t border-white/15 pt-4">
                    <View className="flex-row justify-between">
                      <Text className="text-lg font-bold text-white">Total</Text>
                      <Text className="text-lg font-bold text-white">
                        {formatMoney(subtotal, currency)}
                      </Text>
                    </View>
                  </View>
                </View>

                {placedOrder ? (
                  <View className="mt-6 gap-3">
                    <View className="flex-row items-center gap-2">
                      <Check size={16} color="#8fd39a" />
                      <Text className="flex-1 text-sm text-white/80">
                        Order {placedOrder.reference} reserved. Complete payment in
                        the browser to receive your tickets.
                      </Text>
                    </View>
                    {paymentError ? (
                      <Text className="text-xs text-[#ffb9a7]">
                        Payment could not start: {paymentError}
                      </Text>
                    ) : null}
                    <Pressable
                      onPress={() => router.replace(`/orders/${placedOrder.id}`)}
                      accessibilityRole="button"
                      className="flex-row items-center justify-center gap-2 rounded-full bg-white py-4 active:opacity-80">
                      <Text className="text-sm font-bold text-[#162c67]">
                        View order
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    onPress={() => void continueToPayment()}
                    disabled={!selected || !event || removed || pending}
                    accessibilityRole="button"
                    className="mt-8 flex-row items-center justify-center gap-2 rounded-full bg-[#ff775d] py-4 active:bg-[#ed654e] disabled:opacity-40">
                    {pending ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <>
                        <Text className="text-base font-bold text-white">
                          Continue to payment
                        </Text>
                        <Check size={16} color="#ffffff" />
                      </>
                    )}
                  </Pressable>
                )}
                <Text className="mt-4 text-center text-xs leading-5 text-white/50">
                  Prices come from the organizer. Payment is handled by our
                  provider, and tickets are issued after it clears.
                </Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

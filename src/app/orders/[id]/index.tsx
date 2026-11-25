import { Stack, router, useLocalSearchParams } from "expo-router";
import {
  ArrowLeftCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  QrCode,
  RefreshCw,
  Ticket,
} from "lucide-react-native";
import { useColorScheme } from "nativewind";
import { useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { useOrder } from "@/hooks/api/use-orders";
import { useInitializePayment } from "@/hooks/api/use-payments";
import { useMyTickets } from "@/hooks/api/use-tickets";
import { ApiError } from "@/lib/api";
import { showAlert } from "@/lib/alert";
import {
  formatEventDateTime,
  formatEventRange,
  formatMoney,
} from "@/lib/events/presentation";

function describeError(error: unknown) {
  if (error instanceof ApiError) {
    return error.messages.join("\n");
  }

  return error instanceof Error ? error.message : "Something went wrong.";
}

export default function OrderPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = Array.isArray(id) ? id[0] : id;
  const orderQuery = useOrder(orderId);
  const order = orderQuery.data;
  const ticketsQuery = useMyTickets();
  const payment = useInitializePayment();
  const { width } = useWindowDimensions();
  const wide = width >= 640;
  const { colorScheme } = useColorScheme();
  const accent = colorScheme === "dark" ? "#f5f2ec" : "#111111";

  const tickets = useMemo(
    () =>
      (ticketsQuery.data ?? []).filter(
        (ticket) => ticket.orderItem.order.id === order?.id,
      ),
    [ticketsQuery.data, order?.id],
  );

  if (orderQuery.isPending) {
    return (
      <View className="flex-1 items-center justify-center gap-3 bg-[#f7f6f2] dark:bg-[#0b1020]">
        <ActivityIndicator color="#ff775d" />
        <Text className="text-sm text-[#777773]">Loading order…</Text>
      </View>
    );
  }

  if (orderQuery.isError || !order) {
    return (
      <View className="flex-1 items-center justify-center gap-3 bg-[#f7f6f2] px-6 dark:bg-[#0b1020]">
        <Text className="text-lg font-semibold text-[#111111] dark:text-[#f5f2ec]">
          Order not found
        </Text>
        <Text className="text-center text-sm text-[#777773] dark:text-[#a9a9a3]">
          {orderQuery.error instanceof ApiError
            ? orderQuery.error.message
            : "This order doesn't exist or may have expired."}
        </Text>
        <Pressable
          onPress={() => router.replace("/tickets")}
          accessibilityRole="button">
          <Text className="text-sm font-semibold text-[#ff775d]">My tickets</Text>
        </Pressable>
      </View>
    );
  }

  const paid = order.status === "PAID";
  const upcoming = paid && tickets.some((ticket) => ticket.status === "VALID");
  const event = tickets[0]?.orderItem.ticketType.event;
  const eventColor = "#ff775d";

  return (
    <>
      <Stack.Screen options={{ title: `Order ${order.reference.slice(0, 8)}` }} />
      <ScrollView
        contentContainerStyle={{ backgroundColor: eventColor }}
        showsVerticalScrollIndicator={false}
        contentContainerClassName="flex-grow px-5 pb-10 pt-16">
        <View className="flex-row items-center justify-between py-4">
          <View className="flex-row items-center gap-2.5">
            <View
              style={{ transform: [{ rotate: "-7deg" }] }}
              className="h-[34px] w-[34px] items-center justify-center rounded-[12px] bg-[#ff775d]">
              <View style={{ transform: [{ rotate: "7deg" }] }}>
                <Ticket size={19} color="#ffffff" />
              </View>
            </View>
            <Text className="text-2xl font-bold tracking-[-1.4px] text-white">
              going.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="My tickets"
            onPress={() => router.replace("/tickets")}
            className="flex-row items-center gap-1.5 active:opacity-70">
            <ArrowLeftCircle color="white" size={18} />
            <Text className="text-white">My tickets</Text>
          </Pressable>
        </View>

        <View className="gap-4 pt-4">
          <View className="flex w-full flex-row items-center gap-2 text-white">
            {paid ? <CheckCircle2 color="white" /> : <Clock3 color="white" />}
            <Text className="text-sm font-bold uppercase text-white">
              {paid ? "Order paid" : `Order ${order.status.toLowerCase()}`}
            </Text>
          </View>
          <Text className="text-4xl font-bold text-white">
            {event?.title ?? "Your order"}
          </Text>
          <Text className="text-white/80">
            {order.reference} · {order.items.reduce((sum, item) => sum + item.quantity, 0)}{" "}
            {order.items.length === 1 ? "ticket" : "tickets"}
          </Text>
          {!paid ? (
            <Text className="text-sm text-white/80">
              Reserved until {formatEventDateTime(order.expiresAt)}. Tickets are
              issued after payment clears.
            </Text>
          ) : null}
        </View>

        <View className="mt-8 overflow-hidden rounded-[2rem] bg-white shadow-2xl">
          <View className="gap-8 p-7">
            <View className={wide ? "flex-row gap-5" : "gap-5"}>
              <View className="flex-1">
                <Text className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#777773]">
                  Date &amp; time
                </Text>
                <View className="mt-2 flex-row items-center gap-2">
                  <CalendarDays size={16} color="#ff775d" />
                  <Text className="flex-1 font-semibold text-[#111111]">
                    {event ? formatEventRange(event.startDate, event.endDate) : "—"}
                  </Text>
                </View>
              </View>
              <View className="flex-1">
                <Text className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#777773]">
                  Location
                </Text>
                <View className="mt-2 flex-row items-center gap-2">
                  <QrCode size={16} color="#ff775d" />
                  <Text className="flex-1 font-semibold text-[#111111]">
                    {event?.venue ? event.venue.name : "Online"}
                  </Text>
                </View>
              </View>
            </View>

            <View className="gap-3 rounded-2xl bg-[#f7f7f5] p-6">
              <Text className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#777773]">
                Order summary
              </Text>
              {order.items.map((item) => (
                <View key={item.id} className="flex-row items-center justify-between">
                  <Text className="flex-1 text-sm text-[#111111]">
                    {tickets.find(
                      (ticket) => ticket.orderItem.ticketTypeId === item.ticketTypeId,
                    )?.orderItem.ticketType.name ?? "Ticket"}{" "}
                    <Text className="text-[#777773]">× {item.quantity}</Text>
                  </Text>
                  <Text className="font-semibold text-[#111111]">
                    {formatMoney(item.subtotal, order.currency)}
                  </Text>
                </View>
              ))}
              <View className="flex-row items-center justify-between border-t border-black/10 pt-3">
                <Text className="font-bold text-[#111111]">Total</Text>
                <Text className="font-bold text-[#111111]">
                  {formatMoney(order.total, order.currency)}
                </Text>
              </View>
            </View>

            {upcoming ? (
              <View className="items-center rounded-2xl bg-[#f7f7f5] p-7">
                <View className="mb-4 h-40 w-40 items-center justify-center rounded-2xl border-[8px] border-[#111111] bg-white">
                  <QrCode size={120} color="#111111" strokeWidth={1.2} />
                </View>
                <Text className="font-semibold text-[#111111]">
                  Show this entry code at the door
                </Text>
                {tickets.slice(0, 3).map((ticket) => (
                  <View key={ticket.id} className="mt-3 items-center">
                    <Text className="text-xs font-semibold text-[#111111]">
                      {ticket.ticketNumber}
                    </Text>
                    <Text className="mt-0.5 text-center text-[10px] text-[#777773]">
                      {ticket.qrToken}
                    </Text>
                  </View>
                ))}
                {tickets.length > 3 ? (
                  <Text className="mt-2 text-xs text-[#777773]">
                    + {tickets.length - 3} more in My tickets
                  </Text>
                ) : null}
              </View>
            ) : paid ? (
              <View className="gap-3 rounded-2xl bg-[#f7f7f5] p-7">
                <Text className="text-base font-semibold text-[#111111]">
                  Payment confirmed
                </Text>
                <Text className="text-sm leading-5 text-[#777773]">
                  Tickets are issued as soon as the payment provider confirms the
                  charge. Pull to refresh or check My tickets in a moment.
                </Text>
                <Pressable
                  onPress={() => {
                    void orderQuery.refetch();
                    void ticketsQuery.refetch();
                  }}
                  accessibilityRole="button"
                  className="flex-row items-center gap-2 self-start rounded-full border border-black/15 px-4 py-2 active:bg-black/5">
                  <RefreshCw size={14} color={accent} />
                  <Text className="text-sm font-semibold text-[#111111]">
                    Refresh
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View className="gap-3 rounded-2xl bg-[#f7f7f5] p-7">
                <Text className="text-base font-semibold text-[#111111]">
                  Finish payment to get your tickets
                </Text>
                <Pressable
                  onPress={() => {
                    void payment.mutateAsync(order.id).catch((error: unknown) => {
                      showAlert("Payment could not start", describeError(error));
                    });
                  }}
                  disabled={payment.isPending}
                  accessibilityRole="button"
                  className="flex-row items-center justify-center gap-2 rounded-full bg-[#ff775d] px-5 py-3 active:opacity-80 disabled:opacity-50">
                  {payment.isPending ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text className="text-sm font-semibold text-white">
                      Continue to payment
                    </Text>
                  )}
                </Pressable>
              </View>
            )}
          </View>

          <View
            className={`gap-3 border-t border-dashed border-black/15 bg-[#fafaf8] p-7 ${
              wide ? "flex-row items-center justify-between" : ""
            }`}>
            <Pressable
              onPress={() => router.replace("/")}
              accessibilityRole="button"
              className="items-center justify-center rounded-full bg-[#111111] px-5 py-3 active:bg-[#343434]">
              <Text className="text-sm font-semibold text-white">
                Find another event
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </>
  );
}

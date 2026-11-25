import { router } from "expo-router";

import {
  CalendarDays,
  MapPin,
  QrCode,
  RefreshCw,
  Ticket,
  User,
} from "lucide-react-native";
import { useColorScheme } from "nativewind";
import { useMemo } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import CustomSafeAreaView from "@/components/shared/CustomSafeAreaView";
import { getEventPalette } from "@/constants/event-colors";
import { BottomTabInset, DisplayFont } from "@/constants/theme";
import { useSession } from "@/context/session";
import { useMyTickets } from "@/hooks/api/use-tickets";
import { ApiError, type MyTicket } from "@/lib/api";
import { formatEventDateTime, formatMoney } from "@/lib/events/presentation";

type TicketGroup = {
  id: string;
  reference: string;
  status: string;
  currency: string;
  title: string;
  slug: string;
  startDate: string;
  location: string;
  ticketName: string;
  tickets: MyTicket[];
  total: number;
  upcoming: boolean;
};

const listContentStyle = {
  paddingBottom: BottomTabInset + 32,
  paddingHorizontal: 20,
};

function OrderSeparator() {
  return <View className="h-6" />;
}

function OrderArt({ color }: { color: string }) {
  const palette = getEventPalette(color);

  return (
    <View
      style={{ backgroundColor: palette.background }}
      className="h-20 w-20 overflow-hidden rounded-2xl">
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

export default function TicketsScreen() {
  const { width } = useWindowDimensions();
  const wide = width >= 640;
  const { access } = useSession();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const mutedColor = isDark ? "#a9a9a3" : "#777773";
  const signedIn = access === "signed-in";
  const tickets = useMyTickets(signedIn);

  const groups = useMemo<TicketGroup[]>(() => {
    const byOrder = new Map<string, TicketGroup>();

    for (const ticket of tickets.data ?? []) {
      const { orderItem } = ticket;
      const { order, ticketType } = orderItem;
      const event = ticketType.event;
      const existing = byOrder.get(order.id);

      if (existing) {
        existing.tickets.push(ticket);
        existing.total += orderItem.subtotal;
        continue;
      }

      byOrder.set(order.id, {
        id: order.id,
        reference: order.reference,
        status: order.status,
        currency: order.currency,
        title: event.title,
        slug: event.slug,
        startDate: event.startDate,
        location: event.venue
          ? `${event.venue.name}, ${event.venue.address}`
          : "Online",
        ticketName: ticketType.name,
        tickets: [ticket],
        total: orderItem.subtotal,
        upcoming:
          ticket.status === "VALID" &&
          true,
      });
    }

    return [...byOrder.values()];
  }, [tickets.data]);

  const header = (
    <View>
      <View className="flex-row items-center justify-between py-4">
        <View className="flex-row items-center gap-2.5">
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
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Profile"
          onPress={() => router.push("/profile")}
          className="h-10 w-10 items-center justify-center rounded-full active:bg-black/5 dark:active:bg-white/10">
          <User size={16} color={isDark ? "#f5f2ec" : "#111111"} />
        </Pressable>
      </View>

      <View className="pb-6 pt-4">
        <Text className="text-[11px] font-extrabold uppercase tracking-[2px] text-[#ff775d]">
          Your plans
        </Text>
        <Text
          style={{ fontFamily: DisplayFont }}
          className="mt-2 text-5xl font-bold tracking-[-2px] text-[#111111] dark:text-[#f5f2ec]">
          My tickets
        </Text>
        <Text className="mt-3 max-w-lg text-[#777773] dark:text-[#a9a9a3]">
          Everything you&apos;ve booked, all in one place. Your entry code is
          ready when you are.
        </Text>
      </View>
    </View>
  );

  return (
    <CustomSafeAreaView>
      <FlatList
        data={groups}
        keyExtractor={(item) => item.id}
        className="flex-1 bg-[#f7f6f2] dark:bg-[#0b1020]"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={listContentStyle}
        ItemSeparatorComponent={OrderSeparator}
        refreshControl={
          <RefreshControl
            refreshing={tickets.isRefetching && !tickets.isPending}
            onRefresh={() => {
              void tickets.refetch();
            }}
            tintColor={mutedColor}
          />
        }
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View className="items-center gap-3 rounded-3xl bg-white px-6 py-12 dark:bg-[#151b2e]">
            {!signedIn ? (
              <>
                <Ticket size={30} color="#ff775d" />
                <Text className="text-lg font-semibold text-[#111111] dark:text-[#f5f2ec]">
                  Sign in to see your tickets
                </Text>
                <Pressable
                  onPress={() => router.push("/auth")}
                  accessibilityRole="button"
                  className="rounded-full bg-[#ff775d] px-5 py-2.5 active:opacity-80">
                  <Text className="text-sm font-semibold text-white">Sign in</Text>
                </Pressable>
              </>
            ) : tickets.isPending ? (
              <ActivityIndicator color="#ff775d" />
            ) : tickets.isError ? (
              <>
                <RefreshCw size={26} color="#ff775d" />
                <Text className="text-center text-sm text-[#777773] dark:text-[#a9a9a3]">
                  {tickets.error instanceof ApiError
                    ? tickets.error.message
                    : "Could not load your tickets."}
                </Text>
                <Pressable
                  onPress={() => void tickets.refetch()}
                  accessibilityRole="button"
                  className="rounded-full bg-[#ff775d] px-5 py-2.5 active:opacity-80">
                  <Text className="text-sm font-semibold text-white">Try again</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Ticket size={30} color="#ff775d" />
                <Text className="text-lg font-semibold text-[#111111] dark:text-[#f5f2ec]">
                  No tickets yet
                </Text>
                <Text className="text-center text-sm text-[#777773] dark:text-[#a9a9a3]">
                  Find an event you love, then book your spot.
                </Text>
                <Pressable
                  onPress={() => router.push("/")}
                  accessibilityRole="button"
                  className="rounded-full bg-[#111111] px-5 py-2.5 active:opacity-80 dark:bg-[#f5f2ec]">
                  <Text className="text-sm font-semibold text-white dark:text-[#111111]">
                    Explore events
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <View
            style={{
              borderCurve: "continuous",
              boxShadow: "0 12px 35px rgba(0, 0, 0, 0.04)",
            }}
            className="overflow-hidden rounded-3xl border border-black/10 bg-white dark:border-white/10 dark:bg-[#151b2e]">
            <View
              className={
                wide
                  ? "flex-row items-center justify-between gap-6 p-8"
                  : "gap-6 p-6"
              }>
              <View className="min-w-0 flex-1 flex-row items-start gap-4">
                <OrderArt color="#ff775d" />
                <View className="min-w-0 flex-1">
                  <View className="mb-2 flex-row items-center gap-2">
                    <View
                      className={`rounded-full px-2.5 py-1 ${
                        item.upcoming ? "bg-[#e9f4e8]" : "bg-[#f0efed]"
                      }`}>
                      <Text
                        className={`text-[10px] font-bold uppercase tracking-[1.2px] ${
                          item.upcoming ? "text-[#3d6e43]" : "text-[#777773]"
                        }`}>
                        {item.upcoming ? "Upcoming" : item.status}
                      </Text>
                    </View>
                    <Text className="text-xs text-[#999991] dark:text-[#a9a9a3]">
                      {item.reference.slice(0, 8)}
                    </Text>
                  </View>
                  <Text
                    numberOfLines={1}
                    style={{ fontFamily: DisplayFont }}
                    className="text-2xl font-bold tracking-[-0.8px] text-[#111111] dark:text-[#f5f2ec]">
                    {item.title}
                  </Text>
                  <View className="mt-2 gap-1">
                    <View className="flex-row items-center gap-2">
                      <CalendarDays size={16} color={mutedColor} />
                      <Text className="text-sm text-[#777773] dark:text-[#a9a9a3]">
                        {formatEventDateTime(item.startDate)}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-2">
                      <MapPin size={16} color={mutedColor} />
                      <Text className="flex-1 text-sm text-[#777773] dark:text-[#a9a9a3]">
                        {item.location}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              <View className="flex-row items-center justify-between gap-3">
                <View className={wide ? "items-end" : ""}>
                  <Text className="text-xs text-[#999991] dark:text-[#a9a9a3]">
                    {item.tickets.length}{" "}
                    {item.tickets.length === 1 ? "ticket" : "tickets"}
                  </Text>
                  <Text className="text-lg font-bold text-[#111111] dark:text-[#f5f2ec]">
                    {formatMoney(item.total, item.currency)}
                  </Text>
                </View>

                <Pressable
                  accessibilityRole="button"
                  className="flex-row items-center gap-2 rounded-full bg-[#111111] px-4 py-2.5 active:bg-[#343434] dark:bg-[#f5f2ec]"
                  onPress={() =>
                    router.push({ pathname: "/orders/[id]", params: { id: item.id } })
                  }>
                  {item.upcoming ? (
                    <QrCode size={16} color={isDark ? "#111111" : "#ffffff"} />
                  ) : (
                    <Ticket size={16} color={isDark ? "#111111" : "#ffffff"} />
                  )}
                  <Text className="text-sm font-semibold text-white dark:text-[#111111]">
                    {item.upcoming ? "View ticket" : "View details"}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View className="border-t border-black/5 bg-[#fafaf8] px-6 py-3 dark:border-white/10 dark:bg-[#10162a]">
              <Text className="text-xs text-[#999991] dark:text-[#a9a9a3]">
                {item.ticketName} ·{" "}
                {item.tickets[0]?.ticketNumber ?? "Entry code available on the order"}
              </Text>
            </View>
          </View>
        )}
      />
    </CustomSafeAreaView>
  );
}

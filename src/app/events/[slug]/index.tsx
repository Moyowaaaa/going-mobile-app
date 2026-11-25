import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Heart,
  MapPin,
  Minus,
  Plus,
  Share2,
  Ticket,
} from "lucide-react-native";
import { useColorScheme } from "nativewind";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { EventGallery } from "@/components/events/event-gallery";
import { EventArt } from "@/components/home/event-art";
import CustomSafeAreaView from "@/components/shared/CustomSafeAreaView";
import { DisplayFont } from "@/constants/theme";
import { useSession } from "@/context/session";
import { useEvent } from "@/hooks/api/use-events";
import { useEventTickets } from "@/hooks/api/use-tickets";
import { ApiError } from "@/lib/api";
import {
  eventAccent,
  eventCategoryLabel,
  eventLocationLabel,
  formatEventDateTime,
  formatEventRange,
  formatMoney,
} from "@/lib/events/presentation";

export default function EventScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const slugValue = Array.isArray(slug) ? slug[0] : slug;
  const { access } = useSession();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const iconColor = isDark ? "#f5f2ec" : "#111111";
  const muted = isDark ? "#a9a9a3" : "#777773";
  const { width } = useWindowDimensions();
  const wide = width >= 960;
  const [quantity, setQuantity] = useState(1);
  const [saved, setSaved] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);

  const eventQuery = useEvent(slugValue);
  const event = eventQuery.data;
  const ticketsQuery = useEventTickets(event?.id);
  const ticketTypes = ticketsQuery.data ?? [];
  const selected =
    ticketTypes.find((item) => item.id === ticketId) ?? ticketTypes[0] ?? null;
  const available = selected
    ? Math.max(0, selected.quantity - selected.sold - selected.reserved)
    : 0;
  const safeQuantity = Math.min(quantity, Math.max(available, 1));
  const total = selected ? formatMoney(selected.price * safeQuantity, selected.currency) : "—";
  const canBuy =
    event?.status === "PUBLISHED" && Boolean(selected) && available >= safeQuantity;

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  function continueToCheckout() {
    if (!event || !selected || !canBuy) {
      return;
    }

    const next = `/checkout?ticketTypeId=${encodeURIComponent(selected.id)}&quantity=${safeQuantity}&eventSlug=${encodeURIComponent(event.slug)}`;

    if (access !== "signed-in") {
      router.push({ pathname: "/auth", params: { next } });
      return;
    }

    router.push({
      pathname: "/checkout",
      params: {
        ticketTypeId: selected.id,
        quantity: String(safeQuantity),
        eventSlug: event.slug,
      },
    });
  }

  if (eventQuery.isPending) {
    return (
      <CustomSafeAreaView>
        <View className="flex-1 items-center justify-center gap-3">
          <ActivityIndicator color="#ff775d" />
          <Text className="text-sm text-[#777773]">Loading event…</Text>
        </View>
      </CustomSafeAreaView>
    );
  }

  if (eventQuery.isError || !event) {
    return (
      <CustomSafeAreaView>
        <View className="flex-1 items-center justify-center gap-3 px-6">
          <Text className="text-lg font-semibold text-[#111111] dark:text-[#f5f2ec]">
            Event not found
          </Text>
          <Text className="text-center text-sm text-[#777773] dark:text-[#a9a9a3]">
            {eventQuery.error instanceof ApiError
              ? eventQuery.error.message
              : "This event may no longer be available."}
          </Text>
          <Pressable
            onPress={() => router.replace("/")}
            accessibilityRole="button">
            <Text className="text-sm font-semibold text-[#ff775d]">
              Back to explore
            </Text>
          </Pressable>
        </View>
      </CustomSafeAreaView>
    );
  }

  const category = eventCategoryLabel(event.categories[0]);
  const accent = eventAccent(event);
  const location = eventLocationLabel(event);

  const art = (
    <View>
      {event.CoverImage ? (
        <Image
          source={{ uri: event.CoverImage }}
          contentFit="cover"
          style={{
            height: wide ? 520 : 320,
            borderRadius: 20,
            backgroundColor: accent,
          }}
        />
      ) : (
        <EventArt color={accent} label={category} height={wide ? 520 : 320} />
      )}
      <View className="mt-6 flex-row items-center justify-between gap-3">
        <Text
          className="flex-1 text-[11px] font-extrabold uppercase tracking-[2px]"
          style={{ color: accent }}>
          {category} · {location}
        </Text>
        <View className="flex-row gap-2">
          <Pressable
            onPress={() => setSaved((current) => !current)}
            accessibilityRole="button"
            accessibilityLabel={saved ? "Remove saved event" : "Save event"}
            className="h-11 w-11 items-center justify-center rounded-full border border-black/10 active:bg-black/5 dark:border-white/10 dark:active:bg-white/10">
            <Heart
              size={18}
              color={saved ? accent : iconColor}
              fill={saved ? accent : "transparent"}
            />
          </Pressable>
          <Pressable
            onPress={() => {
              Share.share({
                message: `${event.title} · ${formatEventDateTime(event.startDate)} · ${location}`,
              }).catch(() => {});
            }}
            accessibilityRole="button"
            accessibilityLabel="Share event"
            className="h-11 w-11 items-center justify-center rounded-full border border-black/10 active:bg-black/5 dark:border-white/10 dark:active:bg-white/10">
            <Share2 size={18} color={iconColor} />
          </Pressable>
        </View>
      </View>
    </View>
  );

  const details = (
    <View className={wide ? "flex-1 justify-center pl-8" : ""}>
      <Text
        style={{ fontFamily: DisplayFont }}
        className="text-4xl font-bold leading-[44px] tracking-[-2px] text-[#111111] dark:text-[#f5f2ec]">
        {event.title}
      </Text>
      <Text className="mt-5 max-w-md text-base leading-6 text-[#777773] dark:text-[#a9a9a3]">
        {event.description ?? `${category} at ${location}.`}
      </Text>

      <EventGallery images={event.images} coverImage={event.CoverImage} />

<View className="mt-8 gap-4 border-y border-black/10 py-6 dark:border-white/10">
        <View className="flex-row gap-3">
          <CalendarDays size={18} color={accent} />
          <View className="flex-1">
            <Text className="text-sm font-bold text-[#111111] dark:text-[#f5f2ec]">
              {formatEventRange(event.startDate, event.endDate)}
            </Text>
            <Text className="mt-0.5 text-xs text-[#777773] dark:text-[#a9a9a3]">
              Dates shown in your local time
            </Text>
          </View>
        </View>
        <View className="flex-row gap-3">
          <MapPin size={18} color={accent} />
          <View className="flex-1">
            <Text className="text-sm font-bold text-[#111111] dark:text-[#f5f2ec]">
              {location}
            </Text>
          </View>
        </View>
      </View>

      <View className="mt-7 rounded-3xl border border-black/10 bg-white p-5 dark:border-white/10 dark:bg-[#151b2e]">
        <Text className="text-[11px] font-extrabold uppercase tracking-[1.6px] text-[#ff775d]">
          Tickets
        </Text>

        {ticketsQuery.isPending ? (
          <View className="py-6">
            <ActivityIndicator color="#ff775d" />
          </View>
        ) : ticketTypes.length === 0 ? (
          <Text className="mt-3 text-sm text-[#777773] dark:text-[#a9a9a3]">
            Tickets for this event aren&apos;t on sale yet.
          </Text>
        ) : (
          <>
            <View className="mt-3 gap-2">
              {ticketTypes.map((item) => {
                const left = Math.max(0, item.quantity - item.sold - item.reserved);
                const active = selected?.id === item.id;

                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      setTicketId(item.id);
                      setQuantity(1);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    className={`flex-row items-center justify-between rounded-2xl border px-4 py-3 ${
                      active
                        ? "border-[#ff775d] bg-[#ff775d]/5"
                        : "border-black/10 dark:border-white/10"
                    }`}>
                    <View className="min-w-0 flex-1">
                      <Text className="font-semibold text-[#111111] dark:text-[#f5f2ec]">
                        {item.name}
                      </Text>
                      <Text className="mt-0.5 text-xs text-[#777773] dark:text-[#a9a9a3]">
                        {left > 0 ? `${left} available` : "Sold out"}
                      </Text>
                    </View>
                    <Text className="font-bold text-[#111111] dark:text-[#f5f2ec]">
                      {formatMoney(item.price, item.currency)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View className="mt-5 flex-row items-center justify-between gap-3">
              <Text className="text-sm text-[#777773] dark:text-[#a9a9a3]">
                Quantity
              </Text>
              <View className="flex-row items-center gap-3 rounded-full border border-black/10 p-1 dark:border-white/10">
                <Pressable
                  onPress={() => setQuantity((current) => Math.max(1, current - 1))}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease quantity"
                  className="h-8 w-8 items-center justify-center rounded-full active:bg-black/5 dark:active:bg-white/10">
                  <Minus size={16} color={iconColor} />
                </Pressable>
                <Text className="w-5 text-center text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">
                  {safeQuantity}
                </Text>
                <Pressable
                  onPress={() =>
                    setQuantity((current) => Math.min(available, current + 1))
                  }
                  disabled={safeQuantity >= available}
                  accessibilityRole="button"
                  accessibilityLabel="Increase quantity"
                  className="h-8 w-8 items-center justify-center rounded-full active:bg-black/5 dark:active:bg-white/10 disabled:opacity-40">
                  <Plus size={16} color={iconColor} />
                </Pressable>
              </View>
            </View>
            <View className="mt-5 flex-row items-center justify-between border-t border-black/10 pt-4 dark:border-white/10">
              <Text className="text-sm text-[#777773] dark:text-[#a9a9a3]">Total</Text>
              <Text
                style={{ fontFamily: DisplayFont }}
                className="text-2xl font-bold text-[#111111] dark:text-[#f5f2ec]">
                {total}
              </Text>
            </View>
          </>
        )}

        <Pressable
          onPress={continueToCheckout}
          disabled={!canBuy}
          accessibilityRole="button"
          className="mt-4 flex-row items-center justify-center gap-2 rounded-full py-4 active:opacity-80 disabled:opacity-40"
          style={{ backgroundColor: accent }}>
          <Text className="text-sm font-semibold text-white">
            {event.status !== "PUBLISHED" ? "Not available" : "Continue to checkout"}
          </Text>
          <Check size={16} color="#ffffff" />
        </Pressable>
      </View>
    </View>
  );

  return (
    <CustomSafeAreaView>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="px-5 pb-10 pt-2">
        <View className="flex-row items-center justify-between py-3">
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
            onPress={goBack}
            accessibilityRole="button"
            className="flex-row items-center gap-2 active:opacity-70">
            <ArrowLeft size={16} color={muted} />
            <Text className="text-sm font-semibold text-[#777773] dark:text-[#a9a9a3]">
              Back to explore
            </Text>
          </Pressable>
        </View>

        <View className={wide ? "mt-4 flex-row gap-8" : "mt-4 gap-8"}>
          <View className={wide ? "flex-1" : ""}>{art}</View>
          {details}
        </View>
      </ScrollView>
    </CustomSafeAreaView>
  );
}

import {
  ArrowRight,
  Bell,
  Moon,
  Plus,
  ShoppingBag,
  Sun,
  Ticket,
} from "lucide-react-native";
import { useColorScheme } from "nativewind";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EventCard } from "@/components/home/event-card";
import { Hero } from "@/components/home/hero";
import { PopularBillboard } from "@/components/home/popular-billboard";
import { BottomTabInset, DisplayFont } from "@/constants/theme";
import { useEventCategories } from "@/hooks/api/use-categories";
import { useEvents } from "@/hooks/api/use-events";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { ApiError, type EventCategory, type ListEventsParams } from "@/lib/api";
import { eventCategoryLabel } from "@/lib/events/presentation";
import { useRouter } from "expo-router";

/** One page of the feed. The API caps `limit` at 100. */
const FEED_LIMIT = 100;

const SEARCH_DEBOUNCE_MS = 350;

export default function HomeScreen() {
  const { colorScheme, toggleColorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const iconColor = isDark ? "#f5f2ec" : "#111111";
  const router = useRouter();

  const { width } = useWindowDimensions();
  const columns = width >= 700 ? 2 : 1;

  const [activeCategory, setActiveCategory] = useState<EventCategory | null>(null);
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  // No cart endpoint yet, so the badge stays at zero for now.
  const [cartCount] = useState(0);

  const searchTerm = useDebouncedValue(query, SEARCH_DEBOUNCE_MS).trim();

  const params = useMemo<ListEventsParams>(() => {
    // The API replaces `q` with `category` when both are sent, so only one of
    // them goes to the server. With a chip and a search both active, the text
    // narrows the returned page below.
    if (activeCategory) {
      return { category: activeCategory, limit: FEED_LIMIT };
    }

    if (searchTerm) {
      return { q: searchTerm, limit: FEED_LIMIT };
    }

    return { limit: FEED_LIMIT };
  }, [activeCategory, searchTerm]);

  const events = useEvents(params);
  const categories = useEventCategories();

  const visibleEvents = useMemo(() => {
    const page = (events.data?.data ?? []).filter(
  (event) => event.status === "PUBLISHED",
);

    if (!activeCategory || !searchTerm) {
      return page;
    }

    const needle = searchTerm.toLowerCase();

    return page.filter((event) => event.title.toLowerCase().includes(needle));
  }, [events.data, activeCategory, searchTerm]);

  function toggleFavorite(id: string) {
    setFavorites((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-[#f7f6f2] dark:bg-[#0b1020]">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: BottomTabInset + 32 }}
        refreshControl={
          <RefreshControl
            refreshing={events.isRefetching && !events.isPending}
            onRefresh={() => {
              void events.refetch();
            }}
            tintColor={iconColor}
          />
        }>
        {/* Header */}
        <View className="flex-row items-center justify-between px-5 py-4">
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

          <View className="flex-row items-center gap-1">
            <Pressable
              onPress={() => router.push({ pathname: "/notifications" })}
              accessibilityRole="button"
              accessibilityLabel="Notifications"
              className="h-10 w-10 items-center justify-center rounded-full active:bg-black/5 dark:active:bg-white/10">
              <Bell size={20} color={iconColor} />
            </Pressable>

            <Pressable
              onPress={() => router.push("/checkout")}
              accessibilityRole="button"
              accessibilityLabel={`Shopping cart, ${cartCount} items`}
              className="h-10 w-10 items-center justify-center rounded-full active:bg-black/5 dark:active:bg-white/10">
              <ShoppingBag size={20} color={iconColor} />
              <View className="absolute right-1 top-1 h-[15px] min-w-[15px] items-center justify-center rounded-full bg-[#ff775d] px-1">
                <Text className="text-[9px] font-extrabold text-white">{cartCount}</Text>
              </View>
            </Pressable>

            <Pressable
              onPress={toggleColorScheme}
              accessibilityRole="button"
              accessibilityLabel={isDark ? "Switch to light mode" : "Switch to dark mode"}
              className="h-10 w-10 items-center justify-center rounded-full active:bg-black/5 dark:active:bg-white/10">
              {isDark ? <Sun size={20} color={iconColor} /> : <Moon size={20} color={iconColor} />}
            </Pressable>
          </View>
        </View>

        {/* Hero */}
        <View className="px-5 pb-8">
          <Hero
  query={query}
  onChangeQuery={setQuery}
  onSubmit={() => {
    const term = query.trim();
    router.push(term ? { pathname: "/search", params: { q: term } } : "/search");
  }}
/>
        </View>

        {/* Popular */}
        <View className="px-5 pb-10">
          <PopularBillboard />
        </View>

        {/* Explore */}
        <View className="px-5 pb-12">
          <View className="mb-5">
            <Text className="text-[11px] font-extrabold uppercase tracking-[2px] text-[#ff775d]">
              Curated for you
            </Text>
            <Text
              style={{ fontFamily: DisplayFont }}
              className="mt-2 text-[32px] font-bold tracking-[-1.8px] text-[#111111] dark:text-[#f5f2ec]">
              What&apos;s happening
            </Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
            {[
              { key: null as EventCategory | null, label: "For you" },
              ...(categories.data ?? []).map((category) => ({
                key: category as EventCategory | null,
                label: eventCategoryLabel(category),
              })),
            ].map(({ key, label }) => {
              const active = activeCategory === key;

              return (
                <Pressable
                  key={label}
                  onPress={() => setActiveCategory(key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  className={`rounded-full border px-4 py-2 active:opacity-80 ${
                    active
                      ? "border-[#111111] bg-[#111111] dark:border-[#f5f2ec] dark:bg-[#f5f2ec]"
                      : "border-black/10 bg-white dark:border-white/15 dark:bg-[#151b2e]"
                  }`}>
                  <Text
                    className={`text-sm font-medium ${
                      active
                        ? "text-white dark:text-[#111111]"
                        : "text-[#777773] dark:text-[#a9a9a3]"
                    }`}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {events.isPending ? (
            <View className="mt-6 items-center gap-3 py-16">
              <ActivityIndicator color="#ff775d" />
              <Text className="text-sm text-[#777773] dark:text-[#a9a9a3]">Loading events…</Text>
            </View>
          ) : events.isError ? (
            <View className="mt-6 items-center gap-4 rounded-3xl bg-white p-8 dark:bg-[#151b2e]">
              <Text className="text-center text-sm text-[#777773] dark:text-[#a9a9a3]">
                {events.error instanceof ApiError
                  ? events.error.message
                  : "Something went wrong loading events."}
              </Text>
              <Pressable
                onPress={() => events.refetch()}
                accessibilityRole="button"
                className="rounded-full bg-[#ff775d] px-5 py-2.5 active:opacity-80">
                <Text className="text-sm font-semibold text-white">Try again</Text>
              </Pressable>
            </View>
          ) : visibleEvents.length === 0 ? (
            <View className="mt-6 rounded-3xl bg-white p-10 dark:bg-[#151b2e]">
              <Text className="text-center text-[#777773] dark:text-[#a9a9a3]">
                No events found. Try another search.
              </Text>
            </View>
          ) : (
            <View className="mt-6 flex-row flex-wrap gap-x-4 gap-y-8">
              {visibleEvents.map((event) => (
                <View
                  key={event.id}
                  style={{ width: columns === 2 ? "47%" : "100%" }}
                  className="grow-0">
                  <EventCard
                    event={event}
                    favorite={favorites.includes(event.id)}
                    onToggleFavorite={() => toggleFavorite(event.id)}
                  />
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Organize */}
        <View className="bg-[#f0ede8] px-5 py-10 dark:bg-[#111827]">
          <Text className="text-[11px] font-extrabold uppercase tracking-[2px] text-[#ff775d]">
            For the ones who make it happen
          </Text>
          <Text
            style={{ fontFamily: DisplayFont }}
            className="mt-2 max-w-xl text-[30px] font-bold leading-[32px] tracking-[-1.6px] text-[#111111] dark:text-[#f5f2ec]">
            Your event deserves a bigger room.
          </Text>
          <Pressable
            onPress={() => router.push("/events/create")}
            accessibilityRole="button"
            className="mt-6 flex-row items-center gap-2 self-start rounded-full bg-[#ff775d] px-6 py-3 active:opacity-80">
            <Text className="text-sm font-semibold text-white">Create an event</Text>
            <Plus size={16} color="#ffffff" />
          </Pressable>
        </View>

        {/* Footer */}
        <View className="gap-3 px-5 py-8">
          <Text
            style={{ fontFamily: DisplayFont }}
            className="text-lg font-bold tracking-[-0.9px] text-[#111111] dark:text-[#f5f2ec]">
            going.
          </Text>
          <Text className="text-sm text-[#777773] dark:text-[#a9a9a3]">
            Discover your next favorite thing.
          </Text>
          <View className="flex-row items-center gap-5">
            {["Help", "Terms", "Privacy"].map((link) => (
              <Pressable key={link} accessibilityRole="link" className="active:opacity-60">
                <Text className="text-sm text-[#777773] dark:text-[#a9a9a3]">{link}</Text>
              </Pressable>
            ))}
            <View className="flex-1" />
            <ArrowRight size={16} color="#777773" />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

import { FlashList } from "@shopify/flash-list";
import { router, useLocalSearchParams } from "expo-router";
import { Search, SearchX, X } from "lucide-react-native";
import { useColorScheme } from "nativewind";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DiscoveryPanel } from "@/components/search/discovery-panel";
import { ResultRow } from "@/components/search/result-row";
import { BottomTabInset, DisplayFont } from "@/constants/theme";
import { useEventCategories } from "@/hooks/api/use-categories";
import { useEvents } from "@/hooks/api/use-events";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { ApiError, type Event, type EventCategory, type ListEventsParams } from "@/lib/api";
import {
  eventAccent,
  eventCategoryLabel,
  eventLocationLabel,
  formatEventDate,
  formatEventTime,
} from "@/lib/events/presentation";

const SEARCH_DEBOUNCE_MS = 350;
const PAGE_LIMIT = 30;

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const mutedColor = isDark ? "#a9a9a3" : "#777773";

  const { q } = useLocalSearchParams<{ q?: string }>();
  // Keep local edits alongside the route value they came from, so a new `q`
  // parameter replaces the field without an effect-driven extra render.
  const [queryState, setQueryState] = useState({
    source: q,
    value: typeof q === "string" ? q : "",
  });
  const query =
    queryState.source === q
      ? queryState.value
      : typeof q === "string"
        ? q
        : "";
  const setQuery = useCallback(
    (value: string) => setQueryState({ source: q, value }),
    [q],
  );
  const [activeCategory, setActiveCategory] = useState<EventCategory | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);

  const searchTerm = useDebouncedValue(query, SEARCH_DEBOUNCE_MS).trim();
  const isSearching = searchTerm.length > 0 || activeCategory !== null;

  const params = useMemo<ListEventsParams>(() => {
    // The API ignores `q` when `category` is present, so only one goes to
    // the server; the other narrows the returned page on the device.
    if (activeCategory) {
      return { category: activeCategory, limit: PAGE_LIMIT };
    }

    if (searchTerm) {
      return { q: searchTerm, limit: PAGE_LIMIT };
    }

    return { limit: PAGE_LIMIT };
  }, [activeCategory, searchTerm]);

  const events = useEvents(params, isSearching);
  const categories = useEventCategories();
  const trending = useEvents({ limit: 3 }, !isSearching);

  const results = useMemo(() => {
    const page = (events.data?.data ?? []).filter(
  (event) => event.status === "PUBLISHED",
);

    if (!activeCategory || !searchTerm) {
      return page;
    }

    const needle = searchTerm.toLowerCase();

    return page.filter((event) => event.title.toLowerCase().includes(needle));
  }, [events.data, activeCategory, searchTerm]);

  const categoryOptions = useMemo(
    () =>
      (categories.data ?? []).map((category) => ({
        value: category,
        label: eventCategoryLabel(category),
      })),
    [categories.data],
  );

  const rememberSearch = useCallback((term: string) => {
    const value = term.trim();
    if (value.length === 0) return;
    setRecentSearches((previous) =>
      [value, ...previous.filter((item) => item !== value)].slice(0, 6),
    );
  }, []);

  const handleOpenEvent = useCallback((slug: string) => {
    router.push({ pathname: "/events/[slug]", params: { slug } });
  }, []);

  const handleToggleFavorite = useCallback((id: string) => {
    setFavorites((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id],
    );
  }, []);

  const handlePickSearch = useCallback(
    (term: string) => {
      setQuery(term);
      rememberSearch(term);
    },
    [rememberSearch, setQuery],
  );

  const handlePickCategory = useCallback((label: string) => {
    setActiveCategory((previous) => {
      if (previous && eventCategoryLabel(previous) === label) {
        return null;
      }

      return (
        categoryOptions.find((option) => option.label === label)?.value ?? null
      );
    });
  }, [categoryOptions]);

  const handleClearRecent = useCallback(() => {
    setRecentSearches([]);
  }, []);

  const handleClearAll = useCallback(() => {
    setQuery("");
    setActiveCategory(null);
  }, [setQuery]);

  const renderItem = useCallback(
    ({ item }: { item: Event }) => (
      <ResultRow
        slug={item.slug}
        title={item.title}
        category={eventCategoryLabel(item.categories[0])}
        date={formatEventDate(item.startDate)}
        time={formatEventTime(item.startDate)}
        location={eventLocationLabel(item)}
        color={eventAccent(item)}
        favorite={favorites.includes(item.id)}
        onPress={handleOpenEvent}
        onToggleFavorite={handleToggleFavorite}
      />
    ),
    [favorites, handleOpenEvent, handleToggleFavorite],
  );

  const listHeader = isSearching ? (
    <View className="flex-row items-center justify-between pb-4">
      {events.isPending ? (
        <View className="flex-row items-center gap-2">
          <ActivityIndicator size="small" color="#ff775d" />
          <Text className="text-sm text-[#777773] dark:text-[#a9a9a3]">
            Searching…
          </Text>
        </View>
      ) : (
        <Text className="text-sm text-[#777773] dark:text-[#a9a9a3]">
          {results.length} {results.length === 1 ? "event" : "events"}
          {searchTerm.length > 0 ? ` for “${searchTerm}”` : ""}
        </Text>
      )}
      <Pressable
        onPress={handleClearAll}
        accessibilityRole="button"
        className="active:opacity-60">
        <Text className="text-sm font-semibold text-[#ff775d]">Clear</Text>
      </Pressable>
    </View>
  ) : (
    <DiscoveryPanel
      recentSearches={recentSearches}
      onPickSearch={handlePickSearch}
      onClearRecent={handleClearRecent}
      categories={categoryOptions.map((option) => option.label)}
      activeCategory={activeCategory ? eventCategoryLabel(activeCategory) : null}
      onPickCategory={handlePickCategory}
      trending={(trending.data?.data ?? []).map((event) => event.title)}
    />
  );

  const listEmpty = isSearching ? (
    <View className="items-center gap-3 px-6 py-16">
      <SearchX size={32} color={mutedColor} />
      <Text
        style={{ fontFamily: DisplayFont }}
        className="text-xl font-bold tracking-[-0.8px] text-[#111111] dark:text-[#f5f2ec]">
        {events.isError ? "Search unavailable" : "No events found"}
      </Text>
      <Text className="text-center text-sm leading-5 text-[#777773] dark:text-[#a9a9a3]">
        {events.error instanceof ApiError
          ? events.error.message
          : "Try a different artist, venue, or category."}
      </Text>
      <Pressable
        onPress={handleClearAll}
        accessibilityRole="button"
        className="mt-2 rounded-full bg-[#111111] px-5 py-2.5 active:opacity-80 dark:bg-[#f5f2ec]">
        <Text className="text-sm font-semibold text-white dark:text-[#111111]">
          Clear search
        </Text>
      </Pressable>
    </View>
  ) : null;

  return (
    <View className="flex-1 bg-[#f7f6f2] dark:bg-[#0b1020]">
      <View style={{ paddingTop: insets.top + 8 }} className="px-5 pb-3">
        <Text
          style={{ fontFamily: DisplayFont }}
          className="text-[32px] font-bold tracking-[-1.8px] text-[#111111] dark:text-[#f5f2ec]">
          Search
        </Text>

        <View
          style={styles.searchBar}
          className="mt-4 flex-row items-center gap-2 rounded-full bg-white px-4 dark:bg-[#151b2e]">
          <Search size={18} color={mutedColor} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => rememberSearch(query)}
            placeholder="Events, artists, or venues"
            placeholderTextColor={mutedColor}
            accessibilityLabel="Search events"
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            className="flex-1 py-3 text-base text-[#111111] dark:text-[#f5f2ec]"
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery("")}
              accessibilityRole="button"
              accessibilityLabel="Clear search text"
              hitSlop={8}
              className="active:opacity-60">
              <X size={16} color={mutedColor} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <FlashList
        data={results}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        ItemSeparatorComponent={Separator}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  searchBar: {
    borderCurve: "continuous",
    boxShadow: "0 2px 10px rgba(0, 0, 0, 0.05)",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: BottomTabInset + 24,
  },
  separator: {
    height: 8,
  },
});

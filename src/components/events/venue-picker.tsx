import { Check, MapPin, Search, WandSparkles, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
 ActivityIndicator,
 Keyboard,
 Pressable,
 Text,
 TextInput,
 View,
} from "react-native";

import VenueMap from "@/components/events/venue-map";
import {
 hasGoogleMapsKey,
 searchPlaces,
 type PlaceSuggestion,
 type VenueSelection,
} from "@/lib/maps/places";

type Props = {
 value: VenueSelection | null;
 onChange: (venue: VenueSelection | null) => void;
 muted: string;
};

export default function VenuePicker({ value, onChange, muted }: Props) {
 const [query, setQuery] = useState("");
 const [results, setResults] = useState<PlaceSuggestion[]>([]);
 const [loading, setLoading] = useState(false);
 const [error, setError] = useState<string | null>(null);
 const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
 const controllerRef = useRef<AbortController | null>(null);

 useEffect(
  () => () => {
   if (timerRef.current) {
    clearTimeout(timerRef.current);
   }
   controllerRef.current?.abort();
  },
  [],
 );

 function cancelSearch() {
  if (timerRef.current) {
   clearTimeout(timerRef.current);
   timerRef.current = null;
  }
  controllerRef.current?.abort();
  controllerRef.current = null;
 }

 function handleQueryChange(text: string) {
  setQuery(text);
  cancelSearch();

  const term = text.trim();

  if (!hasGoogleMapsKey || term.length < 3) {
   setResults([]);
   setLoading(false);
   setError(null);
   return;
  }

  setLoading(true);
  setError(null);

  const controller = new AbortController();
  controllerRef.current = controller;

  timerRef.current = setTimeout(() => {
   searchPlaces(term, controller.signal)
    .then((places) => {
     if (!controller.signal.aborted) {
      setResults(places);
     }
    })
    .catch((reason: unknown) => {
     if (!controller.signal.aborted) {
      setError(
       reason instanceof Error && reason.message
        ? reason.message
        : "Search is unavailable right now. Please try again.",
      );
      setResults([]);
     }
    })
    .finally(() => {
     if (!controller.signal.aborted) {
      setLoading(false);
      if (controllerRef.current === controller) {
       controllerRef.current = null;
       timerRef.current = null;
      }
     }
    });
  }, 320);
 }

 function selectPlace(place: PlaceSuggestion) {
  cancelSearch();
  Keyboard.dismiss();
  onChange({
   name: place.name,
   address: place.address,
   city: place.city,
   state: place.state,
   country: place.country,
   latitude: place.latitude,
   longitude: place.longitude,
   placeId: place.placeId,
  });
  setQuery("");
  setResults([]);
  setLoading(false);
 }

 function clearVenue() {
  cancelSearch();
  onChange(null);
  setQuery("");
  setResults([]);
  setLoading(false);
  setError(null);
 }

 const placeLabel = [value?.city, value?.country].filter(Boolean).join(", ");
 const showEmpty = query.trim().length >= 3 && !loading && results.length === 0 && !error;

 return (
  <View className="gap-3">
   <View className="flex-row items-center justify-between">
    <Text className="text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">
     Find the venue
    </Text>
    <View className="flex-row items-center gap-1 rounded-full bg-black/5 px-2.5 py-1 dark:bg-white/10">
     <WandSparkles size={11} color={muted} />
     <Text className="text-[10px] font-bold uppercase tracking-[1px] text-[#777773] dark:text-[#a9a9a3]">
      Google Maps
     </Text>
    </View>
   </View>

   {hasGoogleMapsKey ? (
    <View className="gap-2">
     <View className="flex-row items-center gap-2 rounded-xl border border-black/10 bg-[#f7f6f2] px-4 dark:border-white/10 dark:bg-[#0b1020]">
      <Search size={17} color={muted} />
      <TextInput
       value={query}
       onChangeText={handleQueryChange}
       placeholder={value ? "Search for another venue" : "Search a venue, city or address"}
       placeholderTextColor={muted}
       accessibilityLabel="Search for a venue"
       className="flex-1 py-3 text-sm text-[#111111] dark:text-[#f5f2ec]"
      />
      {loading ? <ActivityIndicator size="small" color="#ff775d" /> : null}
      {value && !loading ? (
       <Pressable
        onPress={clearVenue}
        accessibilityRole="button"
        accessibilityLabel="Clear venue"
        className="p-1 active:opacity-60">
        <X size={15} color={muted} />
       </Pressable>
      ) : null}
     </View>

     {results.length > 0 ? (
      <View className="overflow-hidden rounded-2xl border border-black/10 bg-white dark:border-white/10 dark:bg-[#151b2e]">
       {results.map((place, index) => (
        <Pressable
         key={place.id}
         onPress={() => selectPlace(place)}
         accessibilityRole="button"
         className={`flex-row items-start gap-3 px-4 py-3 active:opacity-70 ${
          index > 0 ? "border-t border-black/5 dark:border-white/5" : ""
         }`}>
         <MapPin size={16} color="#ff775d" style={{ marginTop: 2 }} />
         <View className="flex-1 gap-0.5">
          <Text className="text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">
           {place.name}
          </Text>
          <Text className="text-xs text-[#777773] dark:text-[#a9a9a3]" numberOfLines={2}>
           {place.address}
          </Text>
         </View>
        </Pressable>
       ))}
      </View>
     ) : null}

     {showEmpty ? (
      <Text className="text-xs text-[#777773] dark:text-[#a9a9a3]">
       No places found. Try a different name or address.
      </Text>
     ) : null}

     {error ? (
      <Text className="text-xs text-[#c2410c] dark:text-[#ff9b7d]">{error}</Text>
     ) : null}
    </View>
   ) : (
    <Text className="text-xs leading-5 text-[#777773] dark:text-[#a9a9a3]">
     Add EXPO_PUBLIC_GOOGLE_MAPS_API_KEY to enable venue search and map previews.
    </Text>
   )}

   {value ? (
    <View className="gap-3">
     <View className="flex-row items-start gap-3 rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#151b2e]">
      <View className="rounded-full bg-[#ff775d]/15 p-2">
       <Check size={16} color="#ff775d" />
      </View>
      <View className="flex-1 gap-1">
       <Text className="text-sm font-bold text-[#111111] dark:text-[#f5f2ec]">
        {value.name}
       </Text>
       <Text className="text-xs text-[#777773] dark:text-[#a9a9a3]">{value.address}</Text>
       {placeLabel ? (
        <Text className="text-xs text-[#777773] dark:text-[#a9a9a3]">{placeLabel}</Text>
       ) : null}
      </View>
     </View>

     <VenueMap venue={value} muted={muted} />
    </View>
   ) : null}
  </View>
 );
}

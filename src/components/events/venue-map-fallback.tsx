import { Image } from "expo-image";
import { MapPin } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";

import {
 hasCoordinates,
 openInGoogleMaps,
 staticMapUrl,
 type VenueSelection,
} from "@/lib/maps/places";

type Props = {
 venue: VenueSelection | null;
 muted: string;
};

/** Web-safe map preview: static image plus a link into Google Maps. */
export default function VenueMapFallback({ venue, muted }: Props) {
 const mapUrl = staticMapUrl(venue);
 const canOpen = Boolean(venue && (mapUrl || hasCoordinates(venue) || venue.address));

 return (
  <View className="overflow-hidden rounded-2xl border border-black/10 dark:border-white/10">
   {mapUrl ? (
    <Image source={{ uri: mapUrl }} contentFit="cover" style={{ width: "100%", height: 180 }} />
   ) : (
    <View className="h-32 items-center justify-center gap-2 bg-black/5 dark:bg-white/5">
     <MapPin size={22} color={muted} />
     <Text className="text-xs text-[#777773] dark:text-[#a9a9a3]">
      Pick a place to see it on the map.
     </Text>
    </View>
   )}
   {canOpen && venue ? (
    <Pressable
     onPress={() => openInGoogleMaps(venue)}
     accessibilityRole="button"
     className="bg-white px-4 py-3 active:opacity-70 dark:bg-[#151b2e]">
     <Text className="text-xs font-semibold text-[#111111] dark:text-[#f5f2ec]">
      Open in Google Maps
     </Text>
    </Pressable>
   ) : null}
  </View>
 );
}

import { MapPin } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";

import { hasCoordinates, openInGoogleMaps, type VenueSelection } from "@/lib/maps/places";

type Props = {
  venue: VenueSelection | null;
  muted: string;
};

const googleMapId = process.env.EXPO_PUBLIC_GOOGLE_MAP_ID;

export default function VenueMap({ venue, muted }: Props) {
  if (!hasCoordinates(venue) || !venue) {
    return (
      <View className="h-40 items-center justify-center gap-2 rounded-2xl border border-dashed border-black/15 dark:border-white/15">
        <MapPin size={22} color={muted} />
        <Text className="text-xs text-[#777773] dark:text-[#a9a9a3]">
          Pick a place to see it on the map.
        </Text>
      </View>
    );
  }

  const coordinate = { latitude: venue.latitude as number, longitude: venue.longitude as number };

  return (
    <View className="overflow-hidden rounded-2xl border border-black/10 dark:border-white/10">
      <MapView
        provider={PROVIDER_GOOGLE}
        googleMapId={googleMapId}
        style={{ height: 180 }}
        initialRegion={{
          ...coordinate,
          latitudeDelta: 0.012,
          longitudeDelta: 0.012,
        }}
        scrollEnabled={false}
        zoomEnabled={false}
        pitchEnabled={false}
        rotateEnabled={false}>
        <Marker coordinate={coordinate} pinColor="#ff775d" title={venue.name} />
      </MapView>
      <Pressable
        onPress={() => openInGoogleMaps(venue)}
        accessibilityRole="button"
        className="bg-white px-4 py-3 active:opacity-70 dark:bg-[#151b2e]">
        <Text className="text-xs font-semibold text-[#111111] dark:text-[#f5f2ec]">
          Open in Google Maps
        </Text>
      </Pressable>
    </View>
  );
}

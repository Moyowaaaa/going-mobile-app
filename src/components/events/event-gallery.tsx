import { Image } from "expo-image";
import { ChevronLeft, ChevronRight, X } from "lucide-react-native";
import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { DisplayFont } from "@/constants/theme";
import type { EventImage } from "@/lib/api";

type Props = {
  images: EventImage[];
  coverImage?: string | null;
};

/** Read-only gallery. The cover is shown first, followed by uploaded photos. */
export function EventGallery({ images, coverImage }: Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const { width, height } = useWindowDimensions();

  const photos = [
    ...(coverImage ? [{ id: "cover", url: coverImage, label: "Cover" }] : []),
    ...images.map((image) => ({
      id: image.id,
      url: image.url,
      label: `Photo ${image.position + 1}`,
    })),
  ];

  if (photos.length === 0) {
    return null;
  }

  const current = selectedIndex ?? 0;

  function move(delta: number) {
    setSelectedIndex((index) => {
      const from = index ?? 0;

      return (from + delta + photos.length) % photos.length;
    });
  }

  return (
    <View className="mt-8">
      <Text
        style={{ fontFamily: DisplayFont }}
        className="text-lg font-bold tracking-[-0.5px] text-[#111111] dark:text-[#f5f2ec]">
        Gallery
      </Text>
      <Text className="mt-1 text-xs text-[#777773] dark:text-[#a9a9a3]">
        Tap a photo to view it full screen
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 10, paddingVertical: 14 }}>
        {photos.map((photo, index) => (
          <Pressable
            key={photo.id}
            onPress={() => setSelectedIndex(index)}
            accessibilityRole="button"
            accessibilityLabel={`Open ${photo.label}`}
            className="active:opacity-70">
            <Image
              source={{ uri: photo.url }}
              contentFit="cover"
              style={{
                width: 132,
                height: 96,
                borderRadius: 14,
                backgroundColor: "#e7e4df",
              }}
            />
          </Pressable>
        ))}
      </ScrollView>

      <Modal
        visible={selectedIndex !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedIndex(null)}>
        <View
          style={{
            width,
            height,
            backgroundColor: "rgba(6, 8, 14, 0.96)",
          }}
          className="items-center justify-center">
          <Pressable
            onPress={() => setSelectedIndex(null)}
            accessibilityRole="button"
            accessibilityLabel="Close gallery"
            className="absolute right-5 top-14 z-10 h-11 w-11 items-center justify-center rounded-full bg-white/15">
            <X size={22} color="#ffffff" />
          </Pressable>

          <Image
            source={{ uri: photos[current].url }}
            contentFit="contain"
            style={{ width: width - 32, height: height - 190 }}
          />

          <Text className="mt-3 text-sm font-semibold text-white">
            {photos[current].label}
          </Text>
          <Text className="mt-1 text-xs text-white/60">
            {current + 1} of {photos.length}
          </Text>

          {photos.length > 1 ? (
            <View className="mt-5 flex-row gap-3">
              <Pressable
                onPress={() => move(-1)}
                accessibilityRole="button"
                accessibilityLabel="Previous photo"
                className="h-11 w-11 items-center justify-center rounded-full bg-white/15">
                <ChevronLeft size={22} color="#ffffff" />
              </Pressable>
              <Pressable
                onPress={() => move(1)}
                accessibilityRole="button"
                accessibilityLabel="Next photo"
                className="h-11 w-11 items-center justify-center rounded-full bg-white/15">
                <ChevronRight size={22} color="#ffffff" />
              </Pressable>
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

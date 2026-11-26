import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import {
 useRemoveEventImage,
 useReorderEventImages,
 useUploadEventImages,
} from "@/hooks/api/use-events";
import { ApiError, type EventImage, type UploadImage } from "@/lib/api";
import { showAlert } from "@/lib/alert";

const MAX_GALLERY_IMAGES = 10;

type Props = {
 eventId: string;
 images: EventImage[];
 muted: string;
};

function describeError(error: unknown) {
 if (error instanceof ApiError) {
  return error.messages.join("\n");
 }

 return error instanceof Error ? error.message : "Please try again.";
}

export default function GalleryManager({ eventId, images, muted }: Props) {
 const upload = useUploadEventImages();
 const remove = useRemoveEventImage();
 const reorder = useReorderEventImages();
 const [items, setItems] = useState(images);
 const [busy, setBusy] = useState(false);
 const pending = upload.isPending || remove.isPending || reorder.isPending || busy;
 const remaining = MAX_GALLERY_IMAGES - items.length;

 async function pickImages() {
  if (pending || remaining <= 0) {
   return;
  }

  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
   showAlert("Photos needed", "Allow photo access to upload event images.");
   return;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
   mediaTypes: ["images"],
   allowsMultipleSelection: true,
   selectionLimit: remaining,
   quality: 0.85,
  });

  if (result.canceled || result.assets.length === 0) {
   return;
  }

  const selected: UploadImage[] = result.assets.map((asset) => ({
   uri: asset.uri,
   name: asset.fileName ?? undefined,
   mimeType: asset.mimeType,
   file: "file" in asset ? (asset.file as File | undefined) : undefined,
  }));

  try {
   setBusy(true);
   const uploaded = await upload.mutateAsync({ eventId, images: selected });
   setItems(uploaded);
  } catch (error) {
   showAlert("Could not upload images", describeError(error));
  } finally {
   setBusy(false);
  }
 }

 async function deleteImage(imageId: string) {
  try {
   await remove.mutateAsync({ eventId, imageId });
   setItems((current) => current.filter((image) => image.id !== imageId));
  } catch (error) {
   showAlert("Could not delete the image", describeError(error));
  }
 }

 async function move(imageId: string, direction: -1 | 1) {
  const from = items.findIndex((image) => image.id === imageId);
  const to = from + direction;

  if (from < 0 || to < 0 || to >= items.length) {
   return;
  }

  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);

  try {
   await reorder.mutateAsync({
    eventId,
    imageIds: next.map((image) => image.id),
   });
   setItems(next);
  } catch (error) {
   showAlert("Could not reorder images", describeError(error));
  }
 }

 return (
  <View className="gap-4 rounded-3xl border border-black/10 bg-white p-5 dark:border-white/10 dark:bg-[#151b2e]">
   <View className="flex-row items-center justify-between">
    <View className="gap-0.5">
     <Text className="text-base font-bold text-[#111111] dark:text-[#f5f2ec]">
      Event gallery
     </Text>
     <Text className="text-xs text-[#777773] dark:text-[#a9a9a3]">
      {items.length}/{MAX_GALLERY_IMAGES} photos · shown after the cover
     </Text>
    </View>
    {remaining > 0 ? (
     <Pressable
      onPress={() => void pickImages()}
      disabled={pending}
      accessibilityRole="button"
      className="flex-row items-center gap-1.5 rounded-full bg-[#ff775d] px-3.5 py-2 active:opacity-80 disabled:opacity-50">
      {pending ? (
       <ActivityIndicator size="small" color="#ffffff" />
      ) : (
       <ImagePlus size={14} color="#ffffff" />
      )}
      <Text className="text-xs font-bold text-white">Add photos</Text>
     </Pressable>
    ) : null}
   </View>

   {items.length > 0 ? (
    <View className="flex-row flex-wrap gap-3">
     {items.map((image, index) => (
      <View key={image.id} className="gap-1.5">
       <View className="h-24 w-24 overflow-hidden rounded-2xl border border-black/10 dark:border-white/10">
        <Image source={{ uri: image.url }} contentFit="cover" style={{ width: "100%", height: "100%" }} />
       </View>
       <View className="flex-row items-center justify-between">
        <Text className="text-[10px] font-semibold text-[#999991]">#{index + 1}</Text>
        <View className="flex-row items-center gap-0.5">
         <Pressable
          onPress={() => void move(image.id, -1)}
          disabled={pending || index === 0}
          accessibilityRole="button"
          accessibilityLabel={`Move photo ${index + 1} earlier`}
          className="p-1 active:opacity-60 disabled:opacity-30">
          <ArrowLeft size={12} color={muted} />
         </Pressable>
         <Pressable
          onPress={() => void move(image.id, 1)}
          disabled={pending || index === items.length - 1}
          accessibilityRole="button"
          accessibilityLabel={`Move photo ${index + 1} later`}
          className="p-1 active:opacity-60 disabled:opacity-30">
          <ArrowRight size={12} color={muted} />
         </Pressable>
         <Pressable
          onPress={() => void deleteImage(image.id)}
          disabled={pending}
          accessibilityRole="button"
          accessibilityLabel={`Delete photo ${index + 1}`}
          className="p-1 active:opacity-60 disabled:opacity-30">
          <Trash2 size={12} color="#d64545" />
         </Pressable>
        </View>
       </View>
      </View>
     ))}
    </View>
   ) : (
    <Text className="rounded-2xl border border-dashed border-black/15 p-4 text-center text-xs text-[#777773] dark:border-white/15 dark:text-[#a9a9a3]">
     Add photos to give guests a better look at the venue and the experience.
    </Text>
   )}
  </View>
 );
}

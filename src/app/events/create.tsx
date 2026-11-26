import { Image } from "expo-image";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import {
 ArrowLeft,
 ArrowRight,
 CalendarDays,
 Check,
 ImagePlus,
 MapPin,
 Palette,
 Plus,
 Ticket,
 Trash2,
 X,
} from "lucide-react-native";
import { useColorScheme } from "nativewind";
import { useState } from "react";
import {
 ActivityIndicator,
 Pressable,
 ScrollView,
 Text,
 TextInput,
 useWindowDimensions,
 View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import GalleryManager from "@/components/events/gallery-manager";
import VenuePicker from "@/components/events/venue-picker";
import { useEventCategories } from "@/hooks/api/use-categories";
import {
 useCreateEvent,
 useCreateTicketType,
 usePublishEvent,
 usePublishTicketType,
 useUpdateEvent,
 useUploadCover,
} from "@/hooks/api/use-events";
import {
 ApiError,
 type CreateEventInput,
 type CreateTicketTypeInput,
 type Event,
 type EventCategory,
 type EventType,
 type UpdateEventInput,
 type UploadImage,
} from "@/lib/api";
import { showAlert } from "@/lib/alert";
import {
 eventCategoryLabel,
 formatEventRange,
} from "@/lib/events/presentation";
import type { VenueSelection } from "@/lib/maps/places";
import { accentOptions } from "@/constants/event-colors";
import { DisplayFont } from "@/constants/theme";

const defaultCover = require("../../../assets/images/event-create-banner.png");

const fieldClass =
 "rounded-xl border border-black/10 bg-[#f7f6f2] px-4 py-3 text-base font-normal text-[#111111] dark:border-white/10 dark:bg-[#0b1020] dark:text-[#f5f2ec]";

const nairaFormatter = new Intl.NumberFormat("en-NG", {
 style: "currency",
 currency: "NGN",
 maximumFractionDigits: 2,
});

type TicketDraft = {
 id: string;
 name: string;
 description: string;
 price: string;
 quantity: string;
 salesStart: string;
 salesEnd: string;
};

function emptyTicket(): TicketDraft {
 return {
  id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  name: "",
  description: "",
  price: "",
  quantity: "100",
  salesStart: "",
  salesEnd: "",
 };
}

function toIso(date: string, time: string): string | null {
 if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
  return null;
 }

 const parsed = new Date(`${date}T${time}:00`);

 return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function toOptionalDate(value: string): { ok: boolean; iso?: string } {
 const trimmed = value.trim();

 if (!trimmed) {
  return { ok: true };
 }

 if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
  return { ok: false };
 }

 const parsed = new Date(`${trimmed}T00:00:00.000Z`);

 return Number.isNaN(parsed.getTime()) ? { ok: false } : { ok: true, iso: parsed.toISOString() };
}

function describeError(error: unknown) {
 if (error instanceof ApiError) {
  return error.messages.join("\n");
 }

 return error instanceof Error ? error.message : "Please try again.";
}

export default function CreateEventPage() {
 const { colorScheme } = useColorScheme();
 const isDark = colorScheme === "dark";
 const iconColor = isDark ? "#f5f2ec" : "#111111";
 const muted = isDark ? "#a9a9a3" : "#777773";
 const { width } = useWindowDimensions();
 const sideBySide = width >= 960;
 const categories = useEventCategories();

 const [step, setStep] = useState<1 | 2>(1);
 const [createdEvent, setCreatedEvent] = useState<Event | null>(null);
 const [venueChanged, setVenueChanged] = useState(true);

 const [coverImage, setCoverImage] = useState<UploadImage | null>(null);
 const [accent, setAccent] = useState(accentOptions[0]);
 const [name, setName] = useState("");
 const [description, setDescription] = useState("");
 const [startDate, setStartDate] = useState("");
 const [startTime, setStartTime] = useState("18:00");
 const [endTime, setEndTime] = useState("21:00");
 const [locationType, setLocationType] = useState<EventType>("PHYSICAL");
 const [venue, setVenue] = useState<VenueSelection | null>(null);
 const [category, setCategory] = useState<EventCategory | null>(null);

 const [tickets, setTickets] = useState<TicketDraft[]>([]);
 const [ticketName, setTicketName] = useState("");
 const [ticketDescription, setTicketDescription] = useState("");
 const [ticketPrice, setTicketPrice] = useState("");
 const [ticketQuantity, setTicketQuantity] = useState("100");
 const [ticketSalesStart, setTicketSalesStart] = useState("");
 const [ticketSalesEnd, setTicketSalesEnd] = useState("");

 const createEvent = useCreateEvent();
 const updateEvent = useUpdateEvent();
 const uploadCover = useUploadCover();
 const createTicket = useCreateTicketType();
 const publishTicket = usePublishTicketType();
 const publishEvent = usePublishEvent();
 const pending =
  createEvent.isPending ||
  updateEvent.isPending ||
  uploadCover.isPending ||
  createTicket.isPending ||
  publishTicket.isPending ||
  publishEvent.isPending;

 async function pickCover() {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
   showAlert("Photos needed", "Allow photo access to upload a banner.");
   return;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
   mediaTypes: ["images"],
   quality: 0.9,
  });

  if (result.canceled) {
   return;
  }

  const asset = result.assets[0];

  setCoverImage({
   uri: asset.uri,
   name: asset.fileName ?? undefined,
   mimeType: asset.mimeType,
   file: "file" in asset ? asset.file : undefined,
  });
 }

 function buildEventInput(): CreateEventInput | null {
  const title = name.trim();
  const copy = description.trim();
  const start = toIso(startDate, startTime);
  const end = toIso(startDate, endTime);

  if (title.length < 3) {
   showAlert("Add an event name", "Use at least 3 characters.");
   return null;
  }

  if (copy.length < 20) {
   showAlert("Add a description", "Tell guests at least 20 characters about it.");
   return null;
  }

  if (!start || !end || new Date(end) <= new Date(start)) {
   showAlert("Check the date", "Use YYYY-MM-DD and an end time after the start.");
   return null;
  }

  const input: CreateEventInput = {
   title,
   description: copy,
   startDate: start,
   endDate: end,
   categories: category ? [category] : undefined,
   locationType,
   accentColor: accent,
  };

  if (locationType === "PHYSICAL") {
   if (
    !venue ||
    venue.name.trim().length < 3 ||
    !venue.address.trim() ||
    !venue.city.trim() ||
    !venue.country.trim()
   ) {
    showAlert(
     "Add a venue",
     "Search for and select a venue on Google Maps.",
    );
    return null;
   }

   input.venueInput = {
    venue: {
     name: venue.name.trim(),
     address: venue.address.trim(),
     city: venue.city.trim(),
     state: venue.state?.trim() || undefined,
     country: venue.country.trim(),
     latitude: venue.latitude,
     longitude: venue.longitude,
    },
   };
  }

  return input;
 }

 async function saveDraft() {
  if (pending) {
   return;
  }

  const input = buildEventInput();
  if (!input) {
   return;
  }

  try {
   const isNew = !createdEvent;
   let saved = createdEvent;

   if (!saved) {
    saved = await createEvent.mutateAsync(input);
   }

   // Create stores the nested venue; update can reuse that venue id. If the
   // organiser edited the venue after creating the draft, replace it instead.
   const { venueInput, ...details } = input;
   const updatePayload: UpdateEventInput = {
    ...details,
    venueId: isNew ? (saved.venueId ?? undefined) : (createdEvent?.venueId ?? undefined),
   };

   if (!isNew && locationType === "PHYSICAL" && venueChanged) {
    updatePayload.venueInput = venueInput;
   }

   let updated = await updateEvent.mutateAsync({ id: saved.id, input: updatePayload });

   if (coverImage) {
    try {
     updated = await uploadCover.mutateAsync({ id: saved.id, image: coverImage });
    } catch (error) {
     showAlert(
      "Cover not uploaded",
      `The event was saved, but the banner upload failed: ${describeError(error)}`,
     );
    }
   }

   setCreatedEvent(updated);
   setVenueChanged(false);
   setStep(2);
  } catch (error) {
   showAlert("Could not save the draft", describeError(error));
  }
 }

 function ticketInput(draft: TicketDraft): CreateTicketTypeInput | null {
  const ticketTitle = draft.name.trim();
  const amount = Math.round(Number(draft.price) * 100);
  const seats = Number(draft.quantity);
  const salesStart = toOptionalDate(draft.salesStart);
  const salesEnd = toOptionalDate(draft.salesEnd);

  if (ticketTitle.length < 3) {
   showAlert("Add a ticket name", "Use at least 3 characters, e.g. Early bird.");
   return null;
  }

  if (!Number.isFinite(amount) || amount < 0) {
   showAlert("Check the price", "Enter a valid price in NGN. Use 0 for a free ticket.");
   return null;
  }

  if (!Number.isInteger(seats) || seats < 1) {
   showAlert("Check capacity", "Enter how many tickets are available.");
   return null;
  }

  if (!salesStart.ok || !salesEnd.ok) {
   showAlert("Check ticket sales dates", "Use YYYY-MM-DD for the optional sales dates.");
   return null;
  }

  if (salesStart.iso && salesEnd.iso && new Date(salesEnd.iso) <= new Date(salesStart.iso)) {
   showAlert("Check ticket sales dates", "Sales must end after they open.");
   return null;
  }

  return {
   name: ticketTitle,
   description: draft.description.trim() || undefined,
   price: amount,
   quantity: seats,
   currency: "NGN",
   salesStart: salesStart.iso,
   salesEnd: salesEnd.iso,
  };
 }

 function addTicket() {
  const input = ticketInput({
   id: "draft",
   name: ticketName,
   description: ticketDescription,
   price: ticketPrice,
   quantity: ticketQuantity,
   salesStart: ticketSalesStart,
   salesEnd: ticketSalesEnd,
  });

  if (!input) {
   return;
  }

  setTickets((current) => [
   ...current,
   {
    ...emptyTicket(),
    name: input.name,
    description: input.description ?? "",
    price: (input.price / 100).toString(),
    quantity: input.quantity.toString(),
    salesStart: ticketSalesStart,
    salesEnd: ticketSalesEnd,
   },
  ]);
  setTicketName("");
  setTicketDescription("");
  setTicketPrice("");
  setTicketQuantity("100");
  setTicketSalesStart("");
  setTicketSalesEnd("");
 }

 async function saveTicketsAndFinish() {
  if (!createdEvent || pending) {
   return;
  }

  try {
   for (const draft of tickets) {
    const input = ticketInput(draft);
    if (!input) {
     return;
    }

    await createTicket.mutateAsync({ eventId: createdEvent.id, input });
   }

   showAlert("Draft saved", "Your event and tickets are private until you publish.");
   router.replace(`/events/${createdEvent.slug}/manage`);
  } catch (error) {
   showAlert("Could not save the tickets", describeError(error));
  }
 }

 async function publish() {
  if (!createdEvent || pending) {
   return;
  }

  if (tickets.length === 0) {
   showAlert("Add a ticket first", "Guests need at least one ticket type to buy.");
   return;
  }

  try {
   for (const draft of tickets) {
    const input = ticketInput(draft);
    if (!input) {
     return;
    }

    const ticket = await createTicket.mutateAsync({ eventId: createdEvent.id, input });
    await publishTicket.mutateAsync({ eventId: createdEvent.id, ticketId: ticket.id });
   }

   await publishEvent.mutateAsync(createdEvent.id);
   router.replace(`/events/${createdEvent.slug}`);
  } catch (error) {
   showAlert("Could not publish the event", describeError(error));
  }
 }

 const steps = (
  <View className="gap-4">
   <View className="flex-row items-center gap-2">
    {([1, 2] as const).map((value) => {
     const active = step === value;
     const complete = value === 1 && step === 2;

     return (
      <Pressable
       key={value}
       onPress={() => {
        if (value === 1 || createdEvent) {
         setStep(value);
        }
       }}
       accessibilityRole="button"
       accessibilityState={{ selected: active }}
       className="flex-1 flex-row items-center gap-2.5 active:opacity-70">
       <View
        className={`h-8 w-8 items-center justify-center rounded-full border ${
         active
          ? "border-[#ff775d] bg-[#ff775d]"
          : complete
            ? "border-[#ff775d] bg-transparent"
            : "border-black/10 dark:border-white/10"
        }`}>
        {complete ? (
         <Check size={15} color="#ff775d" />
        ) : (
         <Text
          className={`text-xs font-bold ${
           active ? "text-white" : "text-[#777773] dark:text-[#a9a9a3]"
          }`}>
          {value}
         </Text>
        )}
       </View>
       <Text
        className={`text-sm font-semibold ${
         active
          ? "text-[#111111] dark:text-[#f5f2ec]"
          : "text-[#999991] dark:text-[#a9a9a3]"
        }`}>
        {value === 1 ? "Event details" : "Tickets"}
       </Text>
      </Pressable>
     );
    })}
   </View>
   <View className="h-1 overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
    <View
     className="h-full rounded-full bg-[#ff775d]"
     style={{ width: step === 1 ? "50%" : "100%" }}
    />
   </View>
  </View>
 );

 const eventForm = (
  <View className="gap-6 rounded-3xl border border-black/10 bg-white p-6 dark:border-white/10 dark:bg-[#151b2e]">
   <View className="gap-2">
    <Text className="text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">
     Cover image
    </Text>
    <Pressable
     onPress={() => void pickCover()}
     accessibilityRole="button"
     accessibilityLabel="Upload a banner image"
     className="relative min-h-56 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-black/15 dark:border-white/15">
     <Image
      source={coverImage ? { uri: coverImage.uri } : defaultCover}
      contentFit="cover"
      style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
     />
     <View className="absolute inset-0 bg-black/35" />
     <View className="items-center gap-2 px-6">
      <View className="rounded-full bg-white/20 p-3">
       <ImagePlus size={22} color="#ffffff" />
      </View>
      <Text className="text-sm font-semibold text-white">Upload a banner image</Text>
      <Text className="text-center text-xs text-white/75">
       JPG, PNG or WEBP · 1600 × 900 recommended
      </Text>
     </View>
    </Pressable>
    {coverImage ? (
     <Pressable
      onPress={() => setCoverImage(null)}
      accessibilityRole="button"
      className="flex-row items-center gap-1 self-start active:opacity-60">
      <X size={14} color={muted} />
      <Text className="text-xs text-[#777773] dark:text-[#a9a9a3]">Reset image</Text>
     </Pressable>
    ) : null}
   </View>

   <View className="gap-2">
    <Text className="text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">
     Event name
    </Text>
    <TextInput
     value={name}
     onChangeText={setName}
     placeholder="Give your event a name"
     placeholderTextColor={muted}
     className={fieldClass}
    />
   </View>

   <View className="gap-2">
    <Text className="text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">
     Description
    </Text>
    <TextInput
     value={description}
     onChangeText={setDescription}
     placeholder="What should people know?"
     placeholderTextColor={muted}
     multiline
     textAlignVertical="top"
     className={`${fieldClass} min-h-32`}
    />
   </View>

   <View className="gap-2">
    <Text className="text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">
     Category
    </Text>
    <View className="flex-row flex-wrap gap-2">
     {(categories.data ?? []).map((item) => {
      const active = category === item;

      return (
       <Pressable
        key={item}
        onPress={() => setCategory(active ? null : item)}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        className={`rounded-full border px-3.5 py-2 ${
         active
          ? "border-[#111111] bg-[#111111] dark:border-[#f5f2ec] dark:bg-[#f5f2ec]"
          : "border-black/10 dark:border-white/10"
        }`}>
        <Text
         className={`text-xs font-medium ${
          active
           ? "text-white dark:text-[#111111]"
           : "text-[#777773] dark:text-[#a9a9a3]"
         }`}>
         {eventCategoryLabel(item)}
        </Text>
       </Pressable>
      );
     })}
    </View>
   </View>

   <View className="gap-5 sm:flex-row">
    <View className="flex-1 gap-2">
     <Text className="text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">Date</Text>
     <View className="justify-center">
      <View className="absolute left-4 top-3.5 z-10">
       <CalendarDays size={18} color={muted} />
      </View>
      <TextInput
       value={startDate}
       onChangeText={setStartDate}
       placeholder="YYYY-MM-DD"
       placeholderTextColor={muted}
       className={`${fieldClass} pl-11`}
      />
     </View>
    </View>
    <View className="flex-1 gap-2">
     <Text className="text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">
      Starts / ends
     </Text>
     <View className="flex-row gap-2">
      <TextInput
       value={startTime}
       onChangeText={setStartTime}
       placeholder="18:00"
       placeholderTextColor={muted}
       className={`${fieldClass} flex-1`}
      />
      <TextInput
       value={endTime}
       onChangeText={setEndTime}
       placeholder="21:00"
       placeholderTextColor={muted}
       className={`${fieldClass} flex-1`}
      />
     </View>
     <Text className="text-xs text-[#999991] dark:text-[#a9a9a3]">
      Times use your device timezone.
     </Text>
    </View>
   </View>

   <View className="gap-3">
    <Text className="text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">Where</Text>
    <View className="flex-row gap-2 rounded-full bg-black/5 p-1 dark:bg-white/10">
     {(["PHYSICAL", "VIRTUAL"] as const).map((value) => (
      <Pressable
       key={value}
       onPress={() => setLocationType(value)}
       accessibilityRole="button"
       className={`flex-1 rounded-full px-4 py-2 ${
        locationType === value ? "bg-white dark:bg-[#151b2e]" : ""
       }`}>
       <Text className="text-center text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">
        {value === "PHYSICAL" ? "In person" : "Online"}
       </Text>
      </Pressable>
     ))}
    </View>
    {locationType === "PHYSICAL" ? (
     <VenuePicker
      value={venue}
      muted={muted}
      onChange={(next) => {
       setVenue(next);
       setVenueChanged(true);
      }}
     />
    ) : (
     <View className="flex-row items-center gap-2 rounded-2xl bg-black/5 px-4 py-3 dark:bg-white/10">
      <MapPin size={16} color={muted} />
      <Text className="text-sm text-[#777773] dark:text-[#a9a9a3]">
       This event happens online. No venue needed.
      </Text>
     </View>
    )}
   </View>

   <View className="gap-3">
    <View className="flex-row items-center gap-2">
     <Palette size={16} color={muted} />
     <Text className="text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">
      Accent colour
     </Text>
    </View>
    <View className="flex-row flex-wrap gap-3">
     {accentOptions.map((color) => {
      const selected = accent === color;

      return (
       <Pressable
        key={color}
        onPress={() => setAccent(color)}
        accessibilityRole="button"
        accessibilityLabel={`Use ${color} accent`}
        style={{
         backgroundColor: color,
         transform: [{ scale: selected ? 1.1 : 1 }],
        }}
        className="h-10 w-10 rounded-full border-4 border-[#f7f6f2] dark:border-[#0b1020]"
       />
      );
     })}
    </View>
   </View>

   <View className="flex-row items-start gap-3 rounded-2xl bg-[#ff775d]/10 p-4">
    <Ticket size={17} color="#ff775d" style={{ marginTop: 1 }} />
    <Text className="flex-1 text-xs leading-5 text-[#777773] dark:text-[#a9a9a3]">
     Your event is saved as a draft. You will add tickets in the next step and
     choose when to publish.
    </Text>
   </View>

   <Pressable
    onPress={() => void saveDraft()}
    disabled={pending}
    accessibilityRole="button"
    accessibilityState={{ disabled: pending, busy: pending }}
    className="flex-row items-center justify-center gap-2 self-start rounded-full bg-[#ff775d] px-6 py-3 active:opacity-90 disabled:opacity-50">
    {pending ? <ActivityIndicator size="small" color="#ffffff" /> : null}
    <Text className="text-sm font-bold text-white">
     {pending ? "Saving draft…" : "Save draft & add tickets"}
    </Text>
    <ArrowRight size={16} color="#ffffff" />
   </Pressable>
  </View>
 );

 const ticketForm = (
  <View className="gap-6 rounded-3xl border border-black/10 bg-white p-6 dark:border-white/10 dark:bg-[#151b2e]">
   <View className="flex-row items-center gap-3">
    <View className="rounded-2xl bg-[#ff775d]/15 p-3">
     <Ticket size={20} color="#ff775d" />
    </View>
    <View className="flex-1 gap-0.5">
     <Text className="text-base font-bold text-[#111111] dark:text-[#f5f2ec]">
      Ticket types
     </Text>
     <Text className="text-xs text-[#777773] dark:text-[#a9a9a3]">
      Set the price and capacity for each ticket.
     </Text>
    </View>
   </View>

   {tickets.length > 0 ? (
    <View className="gap-2">
     {tickets.map((ticket, index) => (
      <View
       key={ticket.id}
       className="flex-row items-center gap-3 rounded-2xl border border-black/10 px-4 py-3 dark:border-white/10">
       <View className="h-9 w-9 items-center justify-center rounded-full bg-black/5 dark:bg-white/10">
        <Text className="text-xs font-bold text-[#777773] dark:text-[#a9a9a3]">
         {index + 1}
        </Text>
       </View>
       <View className="flex-1 gap-0.5">
        <Text className="text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">
         {ticket.name}
        </Text>
        <Text className="text-xs text-[#777773] dark:text-[#a9a9a3]">
         {ticket.quantity} tickets · {nairaFormatter.format(Number(ticket.price) || 0)}
        </Text>
       </View>
       <Pressable
        onPress={() => setTickets((current) => current.filter((item) => item.id !== ticket.id))}
        accessibilityRole="button"
        accessibilityLabel={`Remove ${ticket.name}`}
        className="p-2 active:opacity-60">
        <Trash2 size={16} color={muted} />
       </Pressable>
      </View>
     ))}
    </View>
   ) : (
    <View className="rounded-2xl border border-dashed border-black/15 p-5 dark:border-white/15">
     <Text className="text-center text-sm text-[#777773] dark:text-[#a9a9a3]">
      No ticket types yet. Add one below to get started.
     </Text>
    </View>
   )}

   <View className="h-px bg-black/5 dark:bg-white/10" />

   <View className="gap-4">
    <Text className="text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">
     Add a ticket type
    </Text>
    <TextInput
     value={ticketName}
     onChangeText={setTicketName}
     placeholder="Name (e.g. General Admission)"
     placeholderTextColor={muted}
     className={fieldClass}
    />
    <TextInput
     value={ticketDescription}
     onChangeText={setTicketDescription}
     placeholder="What is included?"
     placeholderTextColor={muted}
     multiline
     className={`${fieldClass} min-h-20`}
    />
    <View className="flex-row gap-3">
     <View className="flex-1 gap-2">
      <Text className="text-xs font-semibold text-[#777773] dark:text-[#a9a9a3]">
       Price (NGN)
      </Text>
      <TextInput
       value={ticketPrice}
       onChangeText={setTicketPrice}
       placeholder="0.00"
       placeholderTextColor={muted}
       keyboardType="decimal-pad"
       className={fieldClass}
      />
     </View>
     <View className="flex-1 gap-2">
      <Text className="text-xs font-semibold text-[#777773] dark:text-[#a9a9a3]">
       Quantity
      </Text>
      <TextInput
       value={ticketQuantity}
       onChangeText={setTicketQuantity}
       placeholder="100"
       placeholderTextColor={muted}
       keyboardType="number-pad"
       className={fieldClass}
      />
     </View>
    </View>
    <View className="flex-row gap-3">
     <View className="flex-1 gap-2">
      <Text className="text-xs font-semibold text-[#777773] dark:text-[#a9a9a3]">
       Sales start (optional)
      </Text>
      <TextInput
       value={ticketSalesStart}
       onChangeText={setTicketSalesStart}
       placeholder="YYYY-MM-DD"
       placeholderTextColor={muted}
       className={fieldClass}
      />
     </View>
     <View className="flex-1 gap-2">
      <Text className="text-xs font-semibold text-[#777773] dark:text-[#a9a9a3]">
       Sales end (optional)
      </Text>
      <TextInput
       value={ticketSalesEnd}
       onChangeText={setTicketSalesEnd}
       placeholder="YYYY-MM-DD"
       placeholderTextColor={muted}
       className={fieldClass}
      />
     </View>
    </View>

    <Pressable
     onPress={addTicket}
     accessibilityRole="button"
     className="flex-row items-center justify-center gap-2 self-start rounded-full border border-black/10 px-5 py-3 active:opacity-70 dark:border-white/15">
     <Plus size={16} color={iconColor} />
     <Text className="text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">
      Add ticket
     </Text>
    </Pressable>
   </View>

   <View className="h-px bg-black/5 dark:bg-white/10" />

   <View className="gap-3">
    <Pressable
     onPress={() => void publish()}
     disabled={pending}
     accessibilityRole="button"
     accessibilityState={{ disabled: pending, busy: pending }}
     className="flex-row items-center justify-center gap-2 rounded-full bg-[#ff775d] px-6 py-3 active:opacity-90 disabled:opacity-50">
     {pending ? <ActivityIndicator size="small" color="#ffffff" /> : <Check size={17} color="#ffffff" />}
     <Text className="text-sm font-bold text-white">
      {pending ? "Publishing…" : "Publish event"}
     </Text>
    </Pressable>
    <Pressable
     onPress={() => void saveTicketsAndFinish()}
     disabled={pending}
     accessibilityRole="button"
     className="flex-row items-center justify-center gap-2 rounded-full border border-black/10 px-6 py-3 active:opacity-70 disabled:opacity-50 dark:border-white/15">
     <Text className="text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">
      Save as draft & finish later
     </Text>
    </Pressable>
    <Text className="text-center text-xs leading-5 text-[#999991] dark:text-[#a9a9a3]">
     Drafts are only visible to you. Publishing makes the event and its tickets
     available to everyone.
    </Text>
   </View>
  </View>
 );

 const eventSummary = createdEvent ? (
  <View className="gap-4 rounded-3xl border border-black/10 bg-white p-5 dark:border-white/10 dark:bg-[#151b2e]">
   <View className="flex-row items-start gap-3">
    <Image
     source={coverImage ? { uri: coverImage.uri } : defaultCover}
     contentFit="cover"
     style={{ width: 64, height: 64, borderRadius: 16 }}
    />
    <View className="flex-1 gap-1">
     <View className="flex-row items-center gap-2">
      <View className="rounded-full bg-[#ffb942]/20 px-2 py-0.5">
       <Text className="text-[10px] font-bold uppercase tracking-[1px] text-[#a86b00] dark:text-[#ffca6b]">
        {createdEvent.status.toLowerCase()}
       </Text>
      </View>
      <Text className="text-[10px] font-semibold uppercase tracking-[1px] text-[#999991]">
       {eventCategoryLabel(createdEvent.categories[0])}
      </Text>
     </View>
     <Text
      style={{ fontFamily: DisplayFont }}
      className="text-lg font-bold text-[#111111] dark:text-[#f5f2ec]"
      numberOfLines={2}>
      {createdEvent.title}
     </Text>
     <Text className="text-xs text-[#777773] dark:text-[#a9a9a3]">
      {formatEventRange(createdEvent.startDate, createdEvent.endDate)}
     </Text>
    </View>
   </View>
   <Pressable
    onPress={() => setStep(1)}
    accessibilityRole="button"
    className="flex-row items-center gap-1 self-start active:opacity-60">
    <ArrowLeft size={14} color="#ff775d" />
    <Text className="text-xs font-semibold text-[#ff775d]">Edit event details</Text>
   </Pressable>
  </View>
 ) : null;

 const preview = (
  <View className="gap-4">
   <Text className="text-xs font-bold uppercase tracking-[2px] text-[#999991]">
    Live preview
   </Text>
   <View className="overflow-hidden rounded-2xl border border-black/10 dark:border-white/10">
    <Image
     source={coverImage ? { uri: coverImage.uri } : defaultCover}
     contentFit="cover"
     style={{ width: "100%", aspectRatio: 16 / 9 }}
    />
    <View className="p-4">
     <Text style={{ color: accent }} className="text-xs font-bold uppercase tracking-[2px]">
      {category ? eventCategoryLabel(category) : "Your category"}
     </Text>
     <Text
      style={{ fontFamily: DisplayFont }}
      className="mt-2 text-xl font-bold text-[#111111] dark:text-[#f5f2ec]">
      {name.trim() || "Your event title"}
     </Text>
     <Text className="mt-2 text-sm text-[#777773] dark:text-[#a9a9a3]">
      {description.trim() || "The live preview updates as you customize your listing."}
     </Text>
    </View>
   </View>
  </View>
 );

 return (
  <SafeAreaView className="flex-1 bg-[#f7f6f2] dark:bg-[#0b1020]">
   <ScrollView showsVerticalScrollIndicator={false}>
    <View className="flex-row items-center justify-between px-5 py-4">
     <Pressable
      onPress={() => router.back()}
      accessibilityRole="button"
      className="flex-row items-center gap-2.5 active:opacity-70">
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
     </Pressable>
     <Pressable
      onPress={() => router.back()}
      accessibilityRole="button"
      className="flex-row items-center gap-2 active:opacity-60">
      <ArrowLeft size={16} color={muted} />
      <Text className="text-sm font-medium text-[#777773] dark:text-[#a9a9a3]">
       Back to explore
      </Text>
     </Pressable>
    </View>

    <View className="px-5 pb-16 pt-8">
     <View className="mb-8 max-w-2xl gap-8">
      {steps}
      <View className="gap-3">
       <Text className="text-[11px] font-extrabold uppercase tracking-[2px] text-[#ff775d]">
        {step === 1 ? "Step one · Make it happen" : "Step two · Ready your tickets"}
       </Text>
       <Text
        style={{ fontFamily: DisplayFont }}
        className="text-5xl font-bold tracking-[-2px] text-[#111111] dark:text-[#f5f2ec]">
        {step === 1 ? "Create an event." : "Add your tickets."}
       </Text>
       <Text className="text-lg text-[#777773] dark:text-[#a9a9a3]">
        {step === 1
         ? "Build the listing, pick the venue on the map and save it as a draft."
         : "Your event is saved privately. Add ticket types, then publish when you are ready."}
       </Text>
      </View>
     </View>

     {step === 1 ? (
      <View className={sideBySide ? "flex-row items-start gap-8" : "gap-8"}>
       <View className={sideBySide ? "flex-1" : ""}>{eventForm}</View>
       <View className={sideBySide ? "w-[360px]" : ""}>{preview}</View>
      </View>
     ) : (
      <View className={sideBySide ? "flex-row items-start gap-8" : "gap-8"}>
       <View className={sideBySide ? "flex-1 gap-6" : "gap-6"}>
        {createdEvent ? (
         <GalleryManager eventId={createdEvent.id} images={createdEvent.images} muted={muted} />
        ) : null}
        {ticketForm}
       </View>
       <View className={sideBySide ? "w-[360px]" : ""}>
        {eventSummary}
        <View className="mt-4">{preview}</View>
       </View>
      </View>
     )}
    </View>
   </ScrollView>
  </SafeAreaView>
 );
}

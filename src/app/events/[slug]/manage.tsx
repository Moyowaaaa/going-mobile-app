import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import {
 ArrowLeft,
 CalendarDays,
 Check,
 Plus,
 Ticket,
} from "lucide-react-native";
import { useColorScheme } from "nativewind";
import { useState } from "react";
import {
 ActivityIndicator,
 Pressable,
 ScrollView,
 Text,
 TextInput,
 View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import GalleryManager from "@/components/events/gallery-manager";

import {
 useCreateTicketType,
 useEvent,
 usePublishEvent,
 usePublishTicketType,
} from "@/hooks/api/use-events";
import { useEventTickets } from "@/hooks/api/use-tickets";
import {
 ApiError,
 type CreateTicketTypeInput,
 type TicketType,
} from "@/lib/api";
import { showAlert } from "@/lib/alert";
import {
 eventCategoryLabel,
 formatEventRange,
} from "@/lib/events/presentation";
import { DisplayFont } from "@/constants/theme";

const defaultCover = require("../../../../assets/images/event-create-banner.png");

const fieldClass =
 "rounded-xl border border-black/10 bg-[#f7f6f2] px-4 py-3 text-sm text-[#111111] dark:border-white/10 dark:bg-[#0b1020] dark:text-[#f5f2ec]";

const moneyFormatter = new Intl.NumberFormat("en-NG", {
 style: "currency",
 currency: "NGN",
 maximumFractionDigits: 2,
});

function toOptionalDate(value: string): { ok: boolean; iso?: string } {
 const trimmed = value.trim();

 if (!trimmed) {
  return { ok: true };
 }

 if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
  return { ok: false };
 }

 const parsed = new Date(`${trimmed}T00:00:00.000Z`);

 return Number.isNaN(parsed.getTime())
  ? { ok: false }
  : { ok: true, iso: parsed.toISOString() };
}

function describeError(error: unknown) {
 if (error instanceof ApiError) {
  return error.messages.join("\n");
 }

 return error instanceof Error ? error.message : "Please try again.";
}

export default function ManageEventPage() {
 const { slug } = useLocalSearchParams<{ slug: string }>();
 const { colorScheme } = useColorScheme();
 const isDark = colorScheme === "dark";
 const muted = isDark ? "#a9a9a3" : "#777773";

 const eventQuery = useEvent(slug);
 const event = eventQuery.data;
 const ticketsQuery = useEventTickets(event?.id);
 const ticketTypes = ticketsQuery.data ?? [];

 const createTicket = useCreateTicketType();
 const publishTicket = usePublishTicketType();
 const publishEvent = usePublishEvent();
 const pending =
  createTicket.isPending || publishTicket.isPending || publishEvent.isPending;

 const [name, setName] = useState("");
 const [description, setDescription] = useState("");
 const [price, setPrice] = useState("");
 const [quantity, setQuantity] = useState("100");
 const [salesStart, setSalesStart] = useState("");
 const [salesEnd, setSalesEnd] = useState("");

 function buildTicketInput(): CreateTicketTypeInput | null {
  const title = name.trim();
  const amount = Math.round(Number(price) * 100);
  const seats = Number(quantity);
  const start = toOptionalDate(salesStart);
  const end = toOptionalDate(salesEnd);

  if (title.length < 3) {
   showAlert("Add a ticket name", "Use at least 3 characters.");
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

  if (!start.ok || !end.ok) {
   showAlert("Check sales dates", "Use YYYY-MM-DD for optional sales dates.");
   return null;
  }

  if (start.iso && end.iso && new Date(end.iso) <= new Date(start.iso)) {
   showAlert("Check sales dates", "Sales must end after they open.");
   return null;
  }

  return {
   name: title,
   description: description.trim() || undefined,
   price: amount,
   quantity: seats,
   currency: "NGN",
   salesStart: start.iso,
   salesEnd: end.iso,
  };
 }

 function resetForm() {
  setName("");
  setDescription("");
  setPrice("");
  setQuantity("100");
  setSalesStart("");
  setSalesEnd("");
 }

 async function addTicket() {
  if (!event || pending) {
   return;
  }

  const input = buildTicketInput();
  if (!input) {
   return;
  }

  try {
   await createTicket.mutateAsync({ eventId: event.id, input });
   resetForm();
  } catch (error) {
   showAlert("Could not add the ticket", describeError(error));
  }
 }

 async function publishOne(ticket: TicketType) {
  if (!event || pending) {
   return;
  }

  try {
   await publishTicket.mutateAsync({ eventId: event.id, ticketId: ticket.id });
  } catch (error) {
   showAlert("Could not publish the ticket", describeError(error));
  }
 }

 async function publish() {
  if (!event || pending) {
   return;
  }

  const drafts = ticketTypes.filter((ticket) => ticket.status === "DRAFT");

  if (ticketTypes.length === 0) {
   showAlert("Add a ticket first", "Guests need at least one ticket type to buy.");
   return;
  }

  try {
   for (const ticket of drafts) {
    await publishTicket.mutateAsync({ eventId: event.id, ticketId: ticket.id });
   }

   if (event.status === "DRAFT") {
    await publishEvent.mutateAsync(event.id);
   }

   router.replace(`/events/${event.slug}`);
  } catch (error) {
   showAlert("Could not publish the event", describeError(error));
  }
 }

 if (eventQuery.isPending) {
  return (
   <SafeAreaView className="flex-1 items-center justify-center bg-[#f7f6f2] dark:bg-[#0b1020]">
    <ActivityIndicator size="large" color="#ff775d" />
   </SafeAreaView>
  );
 }

 if (!event) {
  return (
   <SafeAreaView className="flex-1 bg-[#f7f6f2] dark:bg-[#0b1020]">
    <View className="flex-1 items-center justify-center gap-4 px-6">
     <Ticket size={28} color="#ff775d" />
     <Text className="text-center text-base font-semibold text-[#111111] dark:text-[#f5f2ec]">
      This event could not be found.
     </Text>
     <Pressable
      onPress={() => router.back()}
      accessibilityRole="button"
      className="rounded-full bg-[#ff775d] px-5 py-3">
      <Text className="text-sm font-bold text-white">Go back</Text>
     </Pressable>
    </View>
   </SafeAreaView>
  );
 }

 const isDraft = event.status === "DRAFT";
 const draftCount = ticketTypes.filter((ticket) => ticket.status === "DRAFT").length;

 return (
  <SafeAreaView className="flex-1 bg-[#f7f6f2] dark:bg-[#0b1020]">
   <ScrollView showsVerticalScrollIndicator={false}>
    <View className="flex-row items-center justify-between px-5 py-4">
     <Pressable
      onPress={() => router.back()}
      accessibilityRole="button"
      className="flex-row items-center gap-2 active:opacity-60">
      <ArrowLeft size={18} color={muted} />
      <Text className="text-sm font-medium text-[#777773] dark:text-[#a9a9a3]">
       Back
      </Text>
     </Pressable>
     <Pressable
      onPress={() => router.push(`/events/${event.slug}`)}
      accessibilityRole="button"
      className="active:opacity-60">
      <Text className="text-sm font-semibold text-[#ff775d]">View event</Text>
     </Pressable>
    </View>

    <View className="gap-6 px-5 pb-16 pt-6">
     <View className="gap-3">
      <Text className="text-[11px] font-extrabold uppercase tracking-[2px] text-[#ff775d]">
       Organizer tools
      </Text>
      <Text
       style={{ fontFamily: DisplayFont }}
       className="text-4xl font-bold tracking-[-1.8px] text-[#111111] dark:text-[#f5f2ec]">
       Finish your event.
      </Text>
      <Text className="text-base text-[#777773] dark:text-[#a9a9a3]">
       Add ticket types and publish when everything looks right.
      </Text>
     </View>

     <View className="flex-row items-center gap-4 rounded-3xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#151b2e]">
      <Image
       source={event.CoverImage ? { uri: event.CoverImage } : defaultCover}
       contentFit="cover"
       style={{ width: 68, height: 68, borderRadius: 18 }}
      />
      <View className="min-w-0 flex-1 gap-1">
       <View className="flex-row items-center gap-2">
        <View
         className={`rounded-full px-2 py-0.5 ${
          isDraft ? "bg-[#ffb942]/20" : "bg-[#55b8a3]/20"
         }`}>
         <Text
          className={`text-[10px] font-bold uppercase tracking-[1px] ${
           isDraft
            ? "text-[#a86b00] dark:text-[#ffca6b]"
            : "text-[#1d7a64] dark:text-[#8fdcc7]"
          }`}>
          {event.status.toLowerCase()}
         </Text>
        </View>
        <Text className="text-[10px] font-semibold uppercase tracking-[1px] text-[#999991]">
         {eventCategoryLabel(event.categories[0])}
        </Text>
       </View>
       <Text
        style={{ fontFamily: DisplayFont }}
        numberOfLines={2}
        className="text-lg font-bold text-[#111111] dark:text-[#f5f2ec]">
        {event.title}
       </Text>
       <View className="flex-row items-center gap-1.5">
        <CalendarDays size={13} color={muted} />
        <Text className="text-xs text-[#777773] dark:text-[#a9a9a3]">
         {formatEventRange(event.startDate, event.endDate)}
        </Text>
       </View>
      </View>
     </View>

     <View className="gap-4 rounded-3xl border border-black/10 bg-white p-5 dark:border-white/10 dark:bg-[#151b2e]">
      <GalleryManager eventId={event.id} images={event.images} muted={muted} />

 <View className="flex-row items-center justify-between">
       <View className="flex-row items-center gap-2">
        <Ticket size={17} color="#ff775d" />
        <Text className="text-base font-bold text-[#111111] dark:text-[#f5f2ec]">
         Ticket types
        </Text>
       </View>
       <Text className="text-xs text-[#777773] dark:text-[#a9a9a3]">
        {ticketTypes.length} total · {draftCount} draft
       </Text>
      </View>

      {ticketsQuery.isPending ? (
       <ActivityIndicator size="small" color="#ff775d" />
      ) : ticketTypes.length > 0 ? (
       <View className="gap-2">
        {ticketTypes.map((ticket) => (
         <View
          key={ticket.id}
          className="flex-row items-center gap-3 rounded-2xl border border-black/10 px-4 py-3 dark:border-white/10">
          <View className="min-w-0 flex-1 gap-0.5">
           <Text
            numberOfLines={1}
            className="text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">
            {ticket.name}
           </Text>
           <Text className="text-xs text-[#777773] dark:text-[#a9a9a3]">
            {moneyFormatter.format(ticket.price / 100)} · {ticket.sold}/{ticket.quantity} sold
           </Text>
          </View>
          {ticket.status === "DRAFT" ? (
           <Pressable
            onPress={() => void publishOne(ticket)}
            disabled={pending}
            accessibilityRole="button"
            className="rounded-full border border-[#ff775d]/40 px-3 py-1.5 active:opacity-60 disabled:opacity-50">
            <Text className="text-xs font-semibold text-[#ff775d]">Publish</Text>
           </Pressable>
          ) : (
           <Pressable
            accessibilityRole="button"
            className="flex-row items-center gap-1 rounded-full bg-[#55b8a3]/15 px-3 py-1.5">
            <Check size={12} color="#1d7a64" />
            <Text className="text-xs font-semibold text-[#1d7a64] dark:text-[#8fdcc7]">
             Live
            </Text>
           </Pressable>
          )}
         </View>
        ))}
       </View>
      ) : (
       <Text className="rounded-2xl border border-dashed border-black/15 p-4 text-center text-xs text-[#777773] dark:border-white/15 dark:text-[#a9a9a3]">
        No ticket types yet. Add one below.
       </Text>
      )}
     </View>

     {isDraft ? (
      <View className="gap-4 rounded-3xl border border-black/10 bg-white p-5 dark:border-white/10 dark:bg-[#151b2e]">
       <Text className="text-base font-bold text-[#111111] dark:text-[#f5f2ec]">
        Add another ticket type
       </Text>
       <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Name (e.g. Early bird)"
        placeholderTextColor={muted}
        className={fieldClass}
       />
       <TextInput
        value={description}
        onChangeText={setDescription}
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
          value={price}
          onChangeText={setPrice}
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
          value={quantity}
          onChangeText={setQuantity}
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
          value={salesStart}
          onChangeText={setSalesStart}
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
          value={salesEnd}
          onChangeText={setSalesEnd}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={muted}
          className={fieldClass}
         />
        </View>
       </View>
       <Pressable
        onPress={() => void addTicket()}
        disabled={pending}
        accessibilityRole="button"
        className="flex-row items-center justify-center gap-2 self-start rounded-full border border-black/10 px-5 py-3 active:opacity-70 disabled:opacity-50 dark:border-white/15">
        <Plus size={16} color={isDark ? "#f5f2ec" : "#111111"} />
        <Text className="text-sm font-semibold text-[#111111] dark:text-[#f5f2ec]">
         Add ticket
        </Text>
       </Pressable>
      </View>
     ) : null}

     {isDraft ? (
      <View className="gap-3">
       <Pressable
        onPress={() => void publish()}
        disabled={pending}
        accessibilityRole="button"
        className="flex-row items-center justify-center gap-2 rounded-full bg-[#ff775d] px-6 py-3 active:opacity-90 disabled:opacity-50">
        {pending ? (
         <ActivityIndicator size="small" color="#ffffff" />
        ) : (
         <Check size={17} color="#ffffff" />
        )}
        <Text className="text-sm font-bold text-white">
         {pending ? "Publishing…" : "Publish event"}
        </Text>
       </Pressable>
       <Text className="text-center text-xs leading-5 text-[#999991] dark:text-[#a9a9a3]">
        Drafts are private. Publishing makes the event and its tickets available
        to everyone.
       </Text>
      </View>
     ) : (
      <Pressable
       onPress={() => router.push(`/events/${event.slug}`)}
       accessibilityRole="button"
       className="flex-row items-center justify-center gap-2 rounded-full bg-[#55b8a3] px-6 py-3 active:opacity-90">
       <Check size={17} color="#ffffff" />
       <Text className="text-sm font-bold text-white">View published event</Text>
      </Pressable>
     )}
    </View>
   </ScrollView>
  </SafeAreaView>
 );
}

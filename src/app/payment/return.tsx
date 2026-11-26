import { Redirect, router, useLocalSearchParams } from "expo-router";
import { Check, Ticket } from "lucide-react-native";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useOrders } from "@/hooks/api/use-orders";
import { useSession } from "@/context/session";

/** Landing point after the provider's hosted checkout redirects back. */
export default function PaymentReturnPage() {
 const { order } = useLocalSearchParams<{ order?: string }>();
 const { access } = useSession();
 const orders = useOrders(
  { q: order, limit: 1 },
  access === "signed-in" && Boolean(order),
 );
 const match = orders.data?.data[0];

 if (order && match) {
  return <Redirect href={`/orders/${match.id}`} />;
 }

 return (
  <SafeAreaView className="flex-1 bg-[#f7f6f2] dark:bg-[#0b1020]">
   <View className="flex-1 items-center justify-center gap-5 px-8">
    {orders.isPending ? (
     <>
      <ActivityIndicator size="large" color="#ff775d" />
      <Text className="text-center text-sm text-[#777773] dark:text-[#a9a9a3]">
       Confirming your payment…
      </Text>
     </>
    ) : (
     <>
      <View className="h-16 w-16 items-center justify-center rounded-full bg-[#55b8a3]/15">
       <Check size={28} color="#1d7a64" />
      </View>
      <Text className="text-center text-xl font-bold text-[#111111] dark:text-[#f5f2ec]">
       Payment finished
      </Text>
      <Text className="text-center text-sm leading-6 text-[#777773] dark:text-[#a9a9a3]">
       {match
        ? "We are taking you to your order."
        : "If you completed payment, your order and tickets will appear shortly."}
      </Text>
      <Pressable
       onPress={() => router.replace("/tickets")}
       accessibilityRole="button"
       className="flex-row items-center gap-2 rounded-full bg-[#ff775d] px-5 py-3 active:opacity-80">
       <Ticket size={16} color="#ffffff" />
       <Text className="text-sm font-bold text-white">View my tickets</Text>
      </Pressable>
     </>
    )}
   </View>
  </SafeAreaView>
 );
}

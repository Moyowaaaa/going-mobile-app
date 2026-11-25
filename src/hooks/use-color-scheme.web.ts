import { useColorScheme as useNativeWindColorScheme } from "nativewind";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web.
 */
export function useColorScheme() {
  const hasHydrated = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const { colorScheme } = useNativeWindColorScheme();

  return hasHydrated ? colorScheme : "light";
}

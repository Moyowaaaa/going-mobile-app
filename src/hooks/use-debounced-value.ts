import { useEffect, useState } from "react";

/**
 * Follows `value`, but only after it has stopped changing for `delayMs`. Used
 * to keep a text input from firing one network request per keystroke.
 */
export function useDebouncedValue<T>(value: T, delayMs = 350): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);

    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

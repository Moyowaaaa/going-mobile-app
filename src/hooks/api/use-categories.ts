import { useQuery } from "@tanstack/react-query";

import { categoriesApi, queryKeys } from "@/lib/api";

/** The fixed category list the API exposes. It never changes at runtime. */
export function useEventCategories() {
  return useQuery({
    queryKey: queryKeys.categories.all,
    queryFn: ({ signal }) => categoriesApi.list(signal),
    staleTime: Infinity,
  });
}

import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { setFavorite } from "../services/set-favorite";
import { useCatalogScope } from "./use-catalog-scope";
import { assertCatalogScope } from "../utils/assert-catalog-scope";

export function useSetFavorite() {
  const scope = useCatalogScope();
  return useMutation({
    // Variables retain the originating scope even if the user switches server during a mutation.
    mutationFn: async (input: { mediaId: string; favorite: boolean }) => {
      assertCatalogScope(scope);
      const root = scope.root;
      const value = await setFavorite({ ...input, profileId: scope.profileId });
      return { value, root };
    },
    onSuccess: async ({ root }) => {
      await queryClient.invalidateQueries({ queryKey: root });
    },
  });
}

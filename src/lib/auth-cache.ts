import type { QueryClient } from "@tanstack/react-query";

export function createIdentityCacheGuard(queryClient: QueryClient) {
  let identity: string | null | undefined;
  return (nextIdentity: string | null) => {
    if (identity === nextIdentity) return false;
    identity = nextIdentity;
    void queryClient.cancelQueries();
    queryClient.clear();
    return true;
  };
}
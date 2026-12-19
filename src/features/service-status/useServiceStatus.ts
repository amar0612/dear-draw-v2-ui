import { useQuery } from "@tanstack/react-query";
import { useServices } from "../../services/react";
import type { ServiceStatus } from "../../services";

/** Health of the results service. Never throws; refetched every minute while visible. */
export function useServiceStatus() {
  const { health } = useServices();
  return useQuery<ServiceStatus>({
    queryKey: ["service-status"],
    queryFn: ({ signal }) => health.status(signal),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    staleTime: 30_000
  });
}

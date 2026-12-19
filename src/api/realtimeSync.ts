import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useApiRuntime } from "./context";
import { queryKeys } from "./queries";

/**
 * Subscribes to the runtime's push channel, if any, and refetches the changed
 * draw and the result lists through the contract. Returns how updates arrive.
 */
export function useRealtimeSync(): "push" | "polling" {
  const { realtime, mode } = useApiRuntime();
  const qc = useQueryClient();
  useEffect(() => {
    if (!realtime) return;
    return realtime.subscribe((e) => {
      void qc.invalidateQueries({ queryKey: queryKeys.draw(mode, e.draw_id) });
      void qc.invalidateQueries({ queryKey: ["latest", mode] });
      void qc.invalidateQueries({ queryKey: ["results", mode] });
    });
  }, [realtime, qc, mode]);
  return realtime ? "push" : "polling";
}

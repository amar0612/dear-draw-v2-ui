import { useEffect, useState } from "react";
import { useApiRuntime } from "../api/context";

const systemClock = () => new Date();

/** Current time from the runtime clock, re-rendering every `intervalMs`. */
export function useNow(intervalMs = 1000): Date {
  const { clock } = useApiRuntime();
  const read = clock ?? systemClock;
  const [now, setNow] = useState(read);
  useEffect(() => {
    const id = setInterval(() => setNow(read()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs, read]);
  return now;
}

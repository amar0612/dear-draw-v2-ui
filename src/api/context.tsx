import { createContext, useContext, type ReactNode } from "react";
import type { ApiRuntime } from "./config";

const ApiContext = createContext<ApiRuntime | null>(null);

export function ApiProvider({ runtime, children }: { runtime: ApiRuntime; children: ReactNode }) {
  return <ApiContext.Provider value={runtime}>{children}</ApiContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApiRuntime(): ApiRuntime {
  const v = useContext(ApiContext);
  if (!v) throw new Error("useApiRuntime must be used inside ApiProvider");
  return v;
}

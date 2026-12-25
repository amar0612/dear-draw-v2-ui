/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DATA_MODE?: "mock" | "api";
  readonly VITE_API_BASE_URL?: string;
  /** Address of the published results files. Used instead of the API. */
  readonly VITE_RESULTS_URL?: string;
  /** Website: address of the daily official sheet report, shown on the admin page. */
  readonly VITE_CHECKS_URL?: string;
  /** Website: address of the visitor counter (workers/visitors). "1" in the next one shows small numbers too, for the preview. */
  readonly VITE_VISITORS_URL?: string;
  readonly VITE_VISITORS_PREVIEW?: string;
  /** Website: Google AdSense account ("ca-pub-…") and ad unit. No ads unless both are set. */
  readonly VITE_ADSENSE_CLIENT?: string;
  readonly VITE_ADSENSE_SLOT?: string;
  /** "1" draws empty boxes where ads would go. */
  readonly VITE_ADS_PREVIEW?: string;
  readonly VITE_MOCK_SCENARIO?: string;
  readonly VITE_PUSH_URL?: string;
  readonly VITE_ROUTER?: "browser" | "memory";
  readonly VITE_VAPID_PUBLIC_KEY?: string;
  readonly VITE_CUSTOMER_API_URL?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Version shown in the Android app, from android/version.properties. Set only in that build. */
declare const __APP_VERSION__: string;

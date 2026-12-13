import { useRegisterSW } from "virtual:pwa-register/react";

/** Offers a reload when a new app shell is available. Results are never served from the service worker. */
export function UpdatePrompt() {
  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div className="toast" role="status">
      A new version is available.
      <button type="button" className="btn btn--primary" onClick={() => void updateServiceWorker(true)}>
        Reload
      </button>
      <button type="button" className="btn btn--ghost" onClick={() => setNeedRefresh(false)}>
        Later
      </button>
    </div>
  );
}

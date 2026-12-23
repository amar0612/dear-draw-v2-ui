import { useCallback, useEffect, useState, type Ref } from "react";
import { useApiRuntime } from "../api/context";
import { RELEASE_1_DRAWS } from "../app/release";
import { AlertsError, type AlertsClient } from "../push/alerts";
import { useT } from "../i18n";
import { Sheet } from "../premium/components/Sheet";
import { IconBell } from "./icons";
import { BellArt } from "./layout/topArt";

type Status = { kind: "idle" } | { kind: "busy" } | { kind: "done"; text: string } | { kind: "error"; text: string };

function AlertsPanel({ alerts, onClose, onChange }: { alerts: AlertsClient | null; onClose: () => void; onChange: (topics: string[]) => void }) {
  const [enabled, setEnabled] = useState<string[] | null>(null);
  const [picked, setPicked] = useState<string[]>(RELEASE_1_DRAWS.map((d) => d.id));
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const availability = alerts?.availability() ?? null;

  useEffect(() => {
    let live = true;
    void alerts?.current().then((t) => {
      if (!live) return;
      setEnabled(t);
      if (t.length) setPicked(t);
    });
    return () => {
      live = false;
    };
  }, [alerts]);

  const on = (enabled?.length ?? 0) > 0;

  async function save() {
    if (!alerts || picked.length === 0) return;
    setStatus({ kind: "busy" });
    try {
      const t = await alerts.enable(picked);
      setEnabled(t);
      onChange(t);
      setStatus({ kind: "done", text: alerts.demo ? "Demo alerts are on for this browser." : "Alerts are on for this device." });
    } catch (e) {
      setStatus({ kind: "error", text: e instanceof AlertsError ? e.message : "Could not turn on alerts. Try again." });
    }
  }

  async function off() {
    if (!alerts) return;
    setStatus({ kind: "busy" });
    try {
      await alerts.disable();
      setEnabled([]);
      onChange([]);
      setStatus({ kind: "done", text: "Alerts are off." });
    } catch {
      setStatus({ kind: "error", text: "Could not turn off alerts. Try again." });
    }
  }

  return (
    <Sheet title="Result alerts" eyebrow={on ? "On" : "Off"} onClose={onClose} testId="alerts-panel">
        <BellArt />
        <p className="popup__summary">
          Get a message as soon as a result is out. Tap it to open the full result.
        </p>

        {alerts?.demo ? (
          <p className="note note--mock" data-testid="alerts-demo">
            Demo mode: this browser shows the alert itself when a synthetic result is published. Nothing is sent to a server.
          </p>
        ) : null}

        {alerts === null ? (
          <p className="note" data-testid="alerts-unavailable">
            Alerts are not available yet. They start once the alert service is deployed.
          </p>
        ) : availability === "ios-install" ? (
          <div className="note" data-testid="alerts-ios">
            <strong>On iPhone or iPad, add Dear Draw to your Home Screen first.</strong> In Safari, tap Share, then Add to Home Screen, and open Dear
            Draw from there. Alerts then work like any app's notifications (iOS 16.4 or later). There is no charge.
          </div>
        ) : availability === "unsupported" ? (
          <p className="note" data-testid="alerts-unsupported">
            This browser cannot show web notifications. Try Chrome, Edge, Firefox or Safari.
          </p>
        ) : availability === "blocked" ? (
          <p className="note" data-testid="alerts-blocked">
            Notifications are blocked for this site. Allow them in your browser&apos;s site settings, then come back here.
          </p>
        ) : (
          <>
            <fieldset className="alerts__topics">
              <legend className="hud-label">Notify me for</legend>
              {RELEASE_1_DRAWS.map((d) => (
                <label key={d.id} className="alerts__topic">
                  <input
                    type="checkbox"
                    checked={picked.includes(d.id)}
                    onChange={(e) => setPicked((p) => (e.target.checked ? [...p, d.id] : p.filter((x) => x !== d.id)))}
                  />
                  <span>Dear {d.short}</span>
                </label>
              ))}
            </fieldset>
            <div className="alerts__actions">
              <button type="button" className="btn btn--primary" onClick={() => void save()} disabled={picked.length === 0 || status.kind === "busy"}>
                {on ? "Save" : "Turn on alerts"}
              </button>
              {on ? (
                <button type="button" className="btn btn--ghost" onClick={() => void off()} disabled={status.kind === "busy"}>
                  Turn off
                </button>
              ) : null}
            </div>
          </>
        )}
        <p className={`alerts__status${status.kind === "error" ? " is-error" : ""}`} role="status" data-testid="alerts-status">
          {status.kind === "done" || status.kind === "error" ? status.text : status.kind === "busy" ? "Working…" : ""}
        </p>
    </Sheet>
  );
}

/** Bell button that opens the alerts panel. `variant` picks the sidebar row or the compact top-bar icon. */
export function AlertsControl({ variant, buttonRef }: { variant: "side" | "top"; buttonRef?: Ref<HTMLButtonElement> }) {
  const t = useT();
  const { alerts } = useApiRuntime();
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    let live = true;
    void alerts?.current().then((topics) => live && setOn(topics.length > 0));
    return () => {
      live = false;
    };
  }, [alerts]);

  return (
    <>
      <button
        type="button"
        className={variant === "side" ? "alerts-btn" : "top-link"}
        ref={buttonRef}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={variant === "top" ? `Result alerts: ${on ? "on" : "off"}` : undefined}
        data-on={on || undefined}
      >
        {variant === "top" ? <><BellArt /><span>{t("top.alerts")}</span></> : <IconBell />}
        {variant === "side" ? (
          <span>
            Result alerts <small>{on ? "On" : "Off"}</small>
          </span>
        ) : null}
      </button>
      {open ? <AlertsPanel alerts={alerts ?? null} onClose={close} onChange={(topics) => setOn(topics.length > 0)} /> : null}
    </>
  );
}

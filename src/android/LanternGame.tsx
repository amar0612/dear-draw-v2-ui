import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { IconMute, IconSound } from "../components/icons";
import { setSoundOn, ShowSound, soundOn } from "../components/show/sound";
import { useT } from "../i18n";
import "../components/stage/stage.css";
import "../pages/settings.css";
import "./game.css";

interface Lantern { id: number; x: number; y: number; seconds: number; size: number; caught: boolean }

export const GAME_MS = 30_000;
const KEY = "dd.lanterns.v1";
const best = () => { try { return Number(window.localStorage.getItem(KEY)) || 0; } catch { return 0; } };

/**
 * Catch the lanterns: something to do while waiting for a draw. Only a count and this phone's best score:
 * no prizes, coins, streaks or numbers, so it cannot be taken for a bet or a tip.
 */
export function LanternGame() {
  const t = useT();
  const [phase, setPhase] = useState<"ready" | "playing" | "over">("ready");
  const [lanterns, setLanterns] = useState<Lantern[]>([]);
  const [score, setScore] = useState(0);
  const [top, setTop] = useState(best);
  const [left, setLeft] = useState(GAME_MS);
  const [sound, setSound] = useState(soundOn);
  const audio = useRef<ShowSound | null>(null);
  const caught = useRef(new Set<number>());

  const quiet = useCallback(() => { audio.current?.close(); audio.current = null; }, []);
  useEffect(() => quiet, [quiet]);

  useEffect(() => {
    if (phase !== "playing") return;
    const start = Date.now();
    let next = 0;
    let id = 0;
    const finish = () => {
      setPhase("over");
      setLanterns([]);
      const n = caught.current.size;
      if (n > best()) {
        try { window.localStorage.setItem(KEY, String(n)); } catch { /* kept for this visit only */ }
        setTop(n);
      }
    };
    const timer = setInterval(() => {
      const gone = Date.now() - start;
      setLeft(Math.max(0, GAME_MS - gone));
      if (gone >= GAME_MS) return finish();
      if (gone < next) return;
      // Slow at first, quicker towards the end.
      const pace = gone / GAME_MS;
      next = gone + 800 - 400 * pace;
      const lantern = { id: ++id, x: 4 + Math.random() * 76, y: 10 + Math.random() * 70, seconds: 4.4 - 1.8 * pace, size: 0.85 + Math.random() * 0.4, caught: false };
      setLanterns((l) => [...l, lantern]);
    }, 100);
    // Leaving the app ends the round.
    const hide = () => { if (document.hidden) finish(); };
    document.addEventListener("visibilitychange", hide);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", hide); };
  }, [phase]);

  function play() {
    caught.current = new Set();
    setScore(0);
    setLeft(GAME_MS);
    setLanterns([]);
    setPhase("playing");
  }
  function take(id: number) {
    if (caught.current.has(id)) return;
    caught.current.add(id);
    setScore(caught.current.size);
    setLanterns((l) => l.map((k) => (k.id === id ? { ...k, caught: true } : k)));
    if (sound) (audio.current ??= new ShowSound("night", false)).step(caught.current.size - 1);
  }

  return (
    <div className="game">
      <h1>{t("an.game")}</h1>
      <p className="game__bar">
        <span>{t("an.caught")} <b data-testid="score">{score}</b></span>
        <span role="timer">{Math.ceil(left / 1000)}</span>
        <span>{t("an.best")} <b data-testid="best">{top}</b></span>
      </p>
      <div className="game__sky">
        {lanterns.map((l) => (
          <button type="button" key={l.id} className="game__lantern" data-caught={l.caught || undefined} aria-label={t("an.lantern")}
            style={{ left: `${l.x}%`, "--y": `${l.y}%`, "--t": `${l.seconds}s`, "--s": l.size } as CSSProperties}
            onPointerDown={() => take(l.id)} onClick={() => take(l.id)} onAnimationEnd={() => setLanterns((all) => all.filter((k) => k.id !== l.id))}>
            <span className="lantern" />
          </button>
        ))}
        {phase === "playing" ? null : (
          <div className="game__card" role={phase === "over" ? "status" : undefined}>
            <p>{phase === "over" ? t("an.gameOver", { n: score }) : t("an.gameHow")}</p>
            <button type="button" onClick={play}>{t(phase === "over" ? "an.again" : "an.play")}</button>
          </div>
        )}
        <button type="button" className="game__sound" aria-pressed={sound} aria-label={t("r.sound")} onClick={() => { setSoundOn(!sound); setSound(!sound); if (sound) quiet(); }}>
          {sound ? <IconSound /> : <IconMute />}
        </button>
      </div>
      <p className="game__note">{t("an.gameNote")}</p>
    </div>
  );
}

import { useEffect, useState } from "react";
import { auth, type AuthUser } from "./auth/client";
import { ripple } from "./lib/fx";
import { AuthCard } from "./components/AuthCard";
import { Background } from "./components/Background";
import { GlassCard } from "./components/GlassCard";

function initials(u: AuthUser) {
  const src = u.name?.trim() || u.email;
  const parts = src.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (u.name ? parts[1]?.[0] ?? "" : "")).toUpperCase() || "DD";
}

function Welcome({ user, onSignOut }: { user: AuthUser; onSignOut: () => void }) {
  const first = user.name ? user.name.split(" ")[0] : null;
  const words = `You're in${first ? `, ${first}` : ""}.`.split(" ");
  return (
    <GlassCard morphing={false} className="welcome">
      <div className="avatar"><span className="avatar-ring" /><span className="avatar-core">{initials(user)}</span></div>
      <h1 className="welcome-title">
        {words.map((w, i) => <span key={i} style={{ animationDelay: `${0.35 + i * 0.09}s` }}>{w}&nbsp;</span>)}
      </h1>
      <p className="welcome-sub">Signed in as <b>{user.email}</b></p>
      <div className="welcome-chip"><span className="pulse-dot" /> Session secured</div>
      <button className="cta cta--ready cta--wide" onPointerDown={ripple} onClick={onSignOut}>Sign out</button>
    </GlassCard>
  );
}

export function App() {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);
  useEffect(() => { auth.current().then(setUser); }, []);

  return (
    <main className="stage">
      <Background />
      <div className="vignette" aria-hidden />
      {user === undefined ? null : user
        ? <Welcome key="welcome" user={user} onSignOut={async () => { await auth.signOut(); setUser(null); }} />
        : <AuthCard key="auth" onSignedIn={setUser} />}
      <p className="footnote">Results stay free for everyone · an account just keeps your tickets</p>
    </main>
  );
}

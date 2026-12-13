import { useEffect, useState } from "react";
import { auth, type AuthUser } from "./auth/client";
import { AuthCard } from "./components/AuthCard";
import { BrandMark } from "./components/BrandMark";

export function App() {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);
  useEffect(() => { auth.current().then(setUser); }, []);

  return (
    <main className="stage">
      <div className="streaks" aria-hidden><i /><i /><i /><i /><i /></div>
      {user === undefined ? null : user ? (
        <div className="glass glass--welcome">
          <span className="corner corner--tl" aria-hidden /><span className="corner corner--br" aria-hidden />
          <div className="glass-inner">
            <BrandMark size={48} />
            <h1 className="head-title">You're in{user.name ? `, ${user.name.split(" ")[0]}` : ""}.</h1>
            <p className="muted">Signed in as {user.email}</p>
            <button className="cta cta--ready cta--static" onClick={async () => { await auth.signOut(); setUser(null); }}>Sign out</button>
          </div>
        </div>
      ) : (
        <AuthCard onSignedIn={setUser} />
      )}
      <p className="footnote">Results stay free for everyone · an account just keeps your tickets</p>
    </main>
  );
}

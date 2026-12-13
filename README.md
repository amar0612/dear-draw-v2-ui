# Dear Draw V2 UI

Customer-facing web app for Dear Draw 2.0 (React + Vite + TypeScript). Planned as the M3 PWA in
[`dear-draw-v2/docs/ARCHITECTURE.md`](https://github.com/amar0612/dear-draw-v2/blob/main/docs/ARCHITECTURE.md).

## What's here: the sign-in experience

- **Glass card with chamfered corners** over drifting light streaks.
- **Morph between Sign in / Create account / Reset password**: the form blurs out, the Dear Draw mark
  pulses in the centre of the card, the card resizes to the new form and the fields rise back in.
- **Runaway button**: while fields are missing, the submit button slides away from the mouse inside its
  dock, tethered to a dashed socket. It slows down as fields are completed and locks in (and lights up)
  once everything is valid. Status line: "Two fields to fill before it stands still" → "One to go — it is
  slowing down" → "Locked in. Go on then."
- **Never blocks anyone**: the effect is mouse/pen only. On touch screens, with *reduced motion*, or when
  the button is focused with Tab it stays put, and Enter always submits (invalid fields then show errors).
- Inline validation with check marks, show/hide password, Google sign-in, signed-in screen with sign out.

## Auth

`src/auth/client.ts` uses **Supabase Auth** (email + password, Google OAuth, password reset email) when
`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set; the display name is stored in user metadata
as `display_name` (matching `customer.profile.display_name`). With no keys it runs in **demo mode**
(a "demo" pill is shown, nothing is sent anywhere, any valid-looking input signs in).

```bash
cp .env.example .env.local   # optional: add the Supabase URL + anon key
npm install
npm run dev
npm test                     # validation + runaway geometry
npm run build
```

# Dear Draw V2 UI

Customer-facing web app for Dear Draw 2.0 (React + Vite + TypeScript). Planned as the M3 PWA in
[`dear-draw-v2/docs/ARCHITECTURE.md`](https://github.com/amar0612/dear-draw-v2/blob/main/docs/ARCHITECTURE.md).

## What's here: the sign-in experience

**Scene.** Canvas background of flowing light ribbons and twinkling particles, with a glow and parallax
that follow the pointer. The glass card (cut corners) tilts in 3D toward the cursor, carries a light
reflection and a border highlight that track it, and on load assembles from an octagon while its border
draws itself in.

**Mode switch** (sliding tab pill: Sign in / Create account; "Forgot password?" → Reset). The form blurs out,
the card folds into an octagon with light running around its border, the Split D mark assembles (its two
halves slide in from opposite sides) with a scan line and two shockwave rings, the card resizes, then unfolds and the new form
staggers in.

**Runaway submit button.** While fields are missing it slides away from the mouse inside its dock,
squashing and stretching with speed, leaving afterimages, tethered to a dashed socket, and taunting in
speech bubbles ("Nope!", "Too slow"…). It slows as fields are completed; when everything is valid it
throws sparks, lights up with a shine sweep and turns gently magnetic. Submitting too early (any device)
makes it wiggle and complain while the missing fields shake. A progress bar and status line track it.

**Fields.** Floating labels, a spinning gradient focus border, icons that pop on focus, check marks that
draw themselves, inline errors, password strength meter, Caps Lock warning, animated show/hide toggle,
animated checkbox. Buttons ripple on press; the Google button gets a rainbow border and a spinning icon.

**Success.** The button morphs into a spinner, then a green check, lottery-ball confetti bursts out, and
the welcome card enters with an animated avatar ring and word-by-word greeting.

**Never blocks anyone.** Chasing is mouse/pen only; on touch, with reduced motion, or when the button is
focused with Tab it stays put, and Enter always submits. Reduced motion also turns off the tilt,
morph, background motion and confetti.

## Logo

The **Split D**: a solid D cut in two with the halves offset (`src/components/BrandMark.tsx`, inherits
`currentColor`; favicon in `public/favicon.svg`). Explorations: the "Dear Draw logo ideas" canvas.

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

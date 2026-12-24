# Translation

Interface languages: **English** (default), **हिन्दी Hindi**, **বাংলা Bengali** (owner decision, 20 Dec 2026).

- Switch: globe button in the top bar (phones), sidebar (wide screens) and login screens. The choice is kept on the phone (`dd.lang.v1`) and sets the page `lang` so the right Noto font is used.
- Strings live in `src/i18n/en.ts` (reference), `hi.ts` and `bn.ts`. A test fails if a language is missing a string or its `{placeholders}` differ from English.
- A string without a translation falls back to English.
- Draw names (`Dear 1 PM`), ticket numbers, series and amounts stay as printed on tickets, with Latin digits.
- Hindi and Bengali are drafts: **have a native speaker review them before release.**

## Translated so far
- App frame: top bar, bottom bar, sidebar, synthetic-data banner
- Sign-in chooser and both login screens
- Customer dashboard frame and My ledger (header, Today card, summary, tickets panel, insights and report headings, alerts and limits, ticket form)

- Results pages: home, draw pages, result sheet and its search, draw moment, warm numbers and past wins, history (`r.*`, with dates and prize names from `src/i18n/format.ts`)
- Android app: settings and about (`an.*`)

## Still in English
- Android privacy page
- Website only: number check, near numbers, number history, insights, saved numbers
- Find tickets, seller desk, shop ledger
- Ledger details: ticket detail card, charts, export, validation messages

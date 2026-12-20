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

## Still in English
- Results pages (home, draw pages, history, insights, saved numbers, about)
- Find tickets, seller desk, shop ledger
- Ledger details: ticket detail card, charts, export, validation messages

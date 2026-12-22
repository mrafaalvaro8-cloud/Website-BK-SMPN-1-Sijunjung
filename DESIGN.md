# Website BK SMPN 1 Sijunjung — design

> Written in the planning design step (rule 17, `planning.md` §6) on 2026-12-21 for Round 3
> (guru mapel grades + flexible Excel import), extended in place for Round 4 (one Guru role, `/guru`
> with Kelas/Mapel tabs). `DESIGN.md` is the design truth the build follows — read it before
> changing any UI, update it in place when the user changes a decision.
> References: `reference/web-references.md`.
> Approved: 2026-12-21 — user replied `ya` in chat after the plan review; Round 4 approved with
> `1 ya 2 ya 3 ya 4 ya`.

## Direction

- Existing app visual language, no redesign: light `slate-50` canvas, white rounded-2xl cards with
  `slate-200` borders, `blue-600` accent, plain Indonesian labels. Same sticky `AppHeader` and role
  tabs; the phone card layout / desktop table split from the 2026-12-21 UX pass stays.
- What it is not: no glass, no new gradients beyond the existing dashboard hero, no dark mode, no
  new component library, no spreadsheet-style toolbars or sticky frozen columns.
- Axes: hierarchy (page title → toolbar → data), density (compact table on md+, roomy cards on
  phone), navigation (existing role tabs, one more link per role), content emphasis (scores and
  averages with `tabular-nums`), motion (existing hover/focus transitions only).

## References used (opened, not guessed)

| Reference | Link | What we take | Fits stack? |
|---|---|---|---|
| shadcn/ui — Data Table | <https://ui.shadcn.com/docs/components/data-table> | Horizontal table with compact rows, right-aligned numeric cells, empty row state; we skip pagination, sorting, column toggles and row selection | yes — React + Tailwind patterns only; no TanStack dependency added |
| shadcn/ui — Input | <https://ui.shadcn.com/docs/components/input> | Visible label + description + `aria-invalid` on bad values; inline field groups; file input kept inside a label (already in our attendance importer) | yes — Input/Field markup adapted to our Tailwind classes |
| W3C WAI-ARIA APG — Grid pattern | <https://www.w3.org/WAI/ARIA/apg/patterns/grid/> | For editable tabular data, native `<table>` semantics keep row/column headers; inline score inputs need a label each (`aria-label` with student + assessment); no custom ARIA grid keyboard engine | yes — plain HTML semantics |
| 21st.dev search ("editable gradebook table") | <https://21st.dev> | Search returned "Editable Data Table" [id 29311] and "Records Table" [id 23604] as candidates; code not fetched (free quota not spent) | n/a — used for discovery only |

- Pattern the references agree on: a real table with visible headers and labelled inline inputs is
  the readable base; on phone the same data becomes stacked cards (our existing pattern).
- Things we deliberately do not take: shadcn/TanStack code or dependency, dropdown row menus,
  pagination chrome, ARIA grid roving-tabindex engine, any brand or copy.

## Tokens

- **Colour** — kept from `globals.css` + existing Tailwind utilities: page surface `#f8fafc`
  (`bg-slate-50`), card `#ffffff`, text `#0f172a` (`slate-900`), muted `slate-500` (never
  `slate-400` on white), border `slate-200`/`slate-300`, accent `blue-600` (`#2563eb`, focus ring
  too), success `green-700` buttons / `green-100` badges, warning `yellow-100`/`yellow-700`, danger
  `red-600` buttons / `red-100`/`red-700`. Dark mode: no.
- **Type** — `Geist` sans via `--font-geist-sans`; headings `font-bold text-slate-800/900`, page
  section `text-lg sm:text-xl`; body `text-sm`; small meta `text-xs`; numbers `tabular-nums`; score
  cells `text-right`.
- **Space** — Tailwind 4px base; page container `max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8`; cards
  `p-4 sm:p-6`; grids `gap-4 sm:gap-5`.
- **Radius** — cards `rounded-2xl` (dashboard) or `rounded-xl` (tools), controls `rounded-lg`.
- **Shadow / border** — `border border-slate-200` (tools may use `gray-200` as in
  `AttendanceManager`); `shadow-xl` only on the dashboard hero.
- **Motion** — existing `transition-colors` / `transition-[box-shadow,border-color,transform]`
  200ms; reduced-motion handled globally in `globals.css`; no new animation.

## Layout and composition

- Same shell for every role: sticky `AppHeader` (role label, display name, scrollable nav tabs,
  logout) + `<main className="pb-[env(safe-area-inset-bottom)]">`.
- New pages follow the existing tool-page order: heading + count → toolbar card (selects, actions)
  → data table on `md+` / card list below `md` → inline info/error message.
- `/guru` (Round 4): page heading `Guru` + accessible tab strip (`Kelas` | `Mapel`, white card
  pill style matching `AppHeader` tabs). **Kelas** tab: class heading → `Absensi Harian`
  (`AttendanceManager`) → `Rekap Absensi` (table on `md+`, cards on phone) → `Rekap Nilai Kelas`
  (same subject-column table/cards as the old `/teacher/grades`) → `Catatan Siswa`. Without a
  class: amber notice card + `Buka Tab Mapel` button. **Mapel** tab: the old `/subject` content
  (create-assessment card, assessment list) plus `Rekap Nilai Siswa` table (one column per
  assessment + average) under the selected assignment.
- `/guru/nilai/[id]`: header with assessment meta + average, back link `← Kembali ke Mapel`,
  toolbar (export, import, delete), then score table/cards; import preview panel appears above the
  table before saving.
- Breakpoints: mobile-first; `sm` stacks controls one column; `md` shows tables and multi-column
  toolbars; `lg` 3-column dashboard grid.
- Nav: `Dashboard` + `Guru` for Guru; siswa: `Nilai`; Guru BK: `Nilai`; fits the existing
  horizontal scrollable tab strip.

## Components

| Component | Source (own / shadcn / 21st link) | States | Used on |
|---|---|---|---|
| `AppHeader` | own (`src/components/AppHeader.tsx`) | active tab, focus-visible | all pages |
| Tabs (`Kelas` / `Mapel`) | W3C WAI-ARIA APG Tabs — <https://www.w3.org/WAI/ARIA/apg/patterns/tabs/> (`role=tablist/tab/tabpanel`, `aria-selected`, `aria-controls`, `aria-labelledby`, Left/Right/Home/End keys) | selected, hover, focus-visible | `/guru` |
| Toolbar card (select/date/buttons) | own pattern (`AttendanceManager.tsx`) | default, disabled, loading | `/guru`, `/guru/nilai/[id]`, imports |
| Grade table (`md+`) | own `<table>` with `shadcn Data Table` density cue | empty, filled, invalid score (`aria-invalid`) | `/guru/nilai/[id]`, grade views |
| Phone card list | own pattern (`AttendanceManager.tsx`, counselor lists) | empty, filled, invalid input | `/guru/nilai/[id]`, grade views |
| Score input | own `<input inputMode="decimal">` + `shadcn Input` field cues | default, focus, invalid, disabled | `/guru/nilai/[id]` |
| Excel import button + preview panel | own pattern (`AttendanceManager.tsx` label + `sr-only` file input) | idle, parsing, preview, saving, success/error | attendance import, grade import |
| Info/error note | own `text-sm text-green-700` / `text-red-700` inline text | info, error | all tool pages |

## States

- Loading: `Memuat…` text in the page body (existing pattern). Empty: explanatory sentence in a
  bordered card (`Belum ada penugasan mapel. Hubungi Guru BK untuk menugaskan mapel dan kelas
  Anda.`). Error: inline red text above the list/form; preview errors list skipped rows with counts.

## Accessibility

- Focus visible via global `:focus-visible` outline. Contrast ≥ 4.5:1 for body text (use
  `slate-500` minimum). All inputs have visible labels or `aria-label` (student + assessment name);
  file inputs stay `sr-only` inside a label with `focus-within` outline. Touch targets
  `min-h-11 sm:min-h-10`; 16px inputs on `max-width: 640px` and `pointer: coarse` (global). Native
  table markup with `<th scope="col">`/`<th scope="row">`; preview counts use persistent text.
  `aria-invalid` on score inputs outside 0–100.

## Do / Don't

- Do: reuse existing card/table/card-list patterns, plain Indonesian labels, `tabular-nums` for
  scores, `min-w-0`/`break-words` for long names and emails.
- Don't: add a UI library or TanStack Table, add modals, use `text-gray-400`/`text-slate-400` for
  informative text, hide actions behind hover, change the existing header or colour system.

## Check

- To run after build: `npx -y @21st-dev/cli check` on the new/changed UI files (offline, no login)
  plus `npx tsc --noEmit`, `npm run lint`, `npm run build`.
- Looked at: 2026-12-21 — `npx -y @21st-dev/cli check` ran across 52 files (17 info-level findings,
  all on pre-existing Round 1/2 files; none on the Round 3 files), and the build/type/lint checks
  are green. Rendered preview at 375px and desktop width was not captured in this workspace (no
  browser remote debugging); the phone card / desktop table split and touch-target classes were
  checked by code review against the existing UX pass patterns.
- Round 4 (2026-12-21): tabs follow the APG Tabs pattern (link above) and reuse the existing
  pill/segment look; recap tables reuse the Round 3 table/card split; `npx tsc --noEmit`,
  `npm run lint`, and `npm run build` are green; the `/guru` screens themselves are not rendered
  without a real Guru Google login in this workspace (checked by code review and static build,
  plus live route/redirect smoke as an anonymous visitor).

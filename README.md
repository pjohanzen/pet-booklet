# Pet Booklet

A local-first, offline-capable pet health and daily care tracker for multi-pet households. Designed in a tactile vet-booklet style, it keeps medications, vaccinations, weight history, and passport details in one place for daily dose logging and clinic visits — with all records stored on-device.

[![React 18](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Dexie.js](https://img.shields.io/badge/Dexie.js-4-2D6CDF?style=flat-square)](https://dexie.org/)
[![IndexedDB](https://img.shields.io/badge/IndexedDB-local--first-4B5563?style=flat-square)](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API)
[![PWA](https://img.shields.io/badge/PWA-offline--ready-5A0FC8?style=flat-square&logo=pwa&logoColor=white)](https://web.dev/explore/progressive-web-apps)
[![Vitest](https://img.shields.io/badge/Vitest-5.1-6E9F18?style=flat-square&logo=vitest&logoColor=white)](https://vitest.dev/)
[![Playwright](https://img.shields.io/badge/Playwright-E2E-2EAD33?style=flat-square&logo=playwright&logoColor=white)](https://playwright.dev/)

## Key Features

- **Multi-pet workspace** — Manila-style folder tabs with an `All Pets` view (per-pet sections and a shared Today summary) plus individual pet tabs for quick switching.
- **Medication & preventative scheduler** — Supports `daily`, `twice_daily`, `every_8h`, `monthly`, and `custom_days` frequencies, with built-in presets for flea/tick, heartworm, oral tablets, liquid drops, and ear/eye drops. Blister-pack dose bubbles can be popped, skipped, or undone; the dose ledger keeps one log per dose slot keyed by `(medication_id, scheduled_for)`, so re-logging or undoing a dose replaces or removes that slot's row inside a transaction instead of appending duplicates. Overdue checks use a 60-minute grace window, and doses still inside that window carry past midnight instead of being marked missed early. Schedule changes and pauses are preserved in an `earlier_schedules` history.
- **Vaccination booklet** — Species-aware presets for cats and dogs (e.g., Anti-Rabies, FVRCP, 4-in-1, FeLV, 5-in-1 DHPP, 8-in-1, Kennel Cough, Deworming, Flea/Tick, Heartworm) with default intervals used to prefill due dates. Press-to-stamp completion marks a record `GIVEN · DD MMM YYYY` with an undo that stays available only while the record still matches what the stamp wrote. Sticker/document photos can be attached and viewed in a lightbox. Status tracking covers `overdue`, `due_soon` (within 14 days), `up_to_date`, `no_due_date`, and `unscheduled`.
- **Weight log** — Canonical `kg` storage with `kg`/`lb` input and display conversion. Includes a date-scaled interactive SVG scrubber chart (pointer and keyboard scrub, touch-friendly) and a newest-first weigh-in ledger with a "show all" expansion.
- **Animal Health Passport** — Compressed client-side photo storage (WebP with JPEG fallback), allergy banners, one-click microchip ID copy, `tel:` vet phone links, and an unsaved-changes guard when leaving an edited card.
- **Interactive companion mascots** — Official tortoiseshell cat (`TortieMascot`) for the empty, All Pets, and status states, plus customizable Paper-Doll masked-layer companions (`cat`, `dog-pointy`, `dog-floppy`, `dog-fluffy`) composited from a manifest across four poses (`sleeping`, `sitting`, `alert`, `happy`). Coat colors can be sampled client-side on a `<canvas>` from an uploaded pet photo. A `Let cat nap` setting freezes the tortie on static PNGs, and both mascots respect `prefers-reduced-motion`.
- **Clinic & portability utilities** — Printable Vet / Sitter Summary sheet driven by `@media print`, RFC 5545 `.ics` calendar export for vaccines and medications, versioned JSON backup export and validated restore, and a Settings Danger Zone that atomically wipes all records only after typing `DELETE`.
- **Installable offline PWA** — Self-hosted fonts via `@fontsource`, Workbox precaching of the app shell, mascot layers, fonts, and icons, plus an error boundary with a storage-recovery screen and backup export.

## Tech Stack & Architecture

| Layer | Technology |
| --- | --- |
| UI | React 18, TypeScript 5.7 (`strict`), Framer Motion, Lucide React |
| Build | Vite 6, `vite-plugin-pwa` (Workbox `generateSW`, `autoUpdate`) |
| Persistence | Dexie 4 over IndexedDB (`dexie-react-hooks` live queries) |
| Fonts | `@fontsource-variable/fraunces`, `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono` (self-hosted, Latin/Latin-Ext subsets) |
| Unit tests | Vitest 5 with `fake-indexeddb` (Node environment) |
| End-to-end tests | Playwright (desktop 1440×900 and mobile 390×844, `Asia/Manila` timezone) |

**Architecture highlights**

- **Local-first Dexie schema** — A single IndexedDB database (`pet_booklet_db`, schema version 1) with six tables: `pets`, `vaccines`, `medications`, `dose_logs`, `weight_logs`, and `settings`. Compound indexes `[medication_id+scheduled_for]` and `[pet_id+recorded_at]` back dose-slot uniqueness and per-pet weight ordering. There is no API layer; the app requests persistent storage via `navigator.storage.persist()`.
- **Manifest-driven Paper-Doll compositing** — `public/mascot/custom/manifest.json` declares each archetype's poses, canvas sizes, base/lineart/blaze/eye/pattern masks, and pattern layers. `CustomPetMascot` resolves layers from the manifest and tints white masks at runtime with the pet's primary, secondary, tertiary, and eye colors; `samplePetPhotoColors` reads a center-weighted 64×64 canvas sample to derive those colors from a photo.
- **Strict local-timezone date math** — Schedule and status calculations live in `src/lib/schedule.ts` and `src/lib/dates.ts` using local `YYYY-MM-DD` / `YYYY-MM-DDTHH:mm` strings rather than UTC conversions, avoiding off-by-one-day drift. E2E tests pin `Asia/Manila` to exercise this behavior.

## Getting Started

**Prerequisites:** Node.js 22.12+ (required by Vitest 5's engine range; Node 24 and 26 are also supported) and npm. Playwright E2E tests additionally need Chromium installed (`npx playwright install chromium`).

```bash
git clone https://github.com/pjohanzen/pet-booklet.git
cd pet-booklet
npm install
npm run dev
```

Open the URL Vite prints (default `http://localhost:5173`).

No environment variables, backend services, API keys, or accounts are required. Pet Booklet is 100% local-first: the repo has no `.env.example`, no server code, and no network calls for app data.

Production build and local preview:

```bash
npm run build
npm run preview
```

`npm run build` runs the TypeScript typecheck first, then `vite build`, then strips `.DS_Store` and Markdown files from `dist/`.

## Project Structure

```text
.
├── index.html                     # App shell, meta tags, icons
├── package.json
├── vite.config.ts                 # React + VitePWA manifest and Workbox config
├── vitest.config.ts               # Unit tests: tests/unit/**/*.test.ts (node)
├── playwright.config.ts           # E2E: desktop + mobile, preview server on :4199
├── tsconfig.json
├── tsconfig.app.json             # App compiler options (strict, ES2020, bundler)
├── tsconfig.node.json            # Config/script files compiler options
├── public/
│   ├── favicon.ico
│   ├── icons/                     # PWA icons (192, 512, maskable, apple-touch, favicon-32)
│   └── mascot/
│       ├── gifs/                  # Tortie animations (alert, box, happy, pet, sitting, sleeping)
│       ├── png/                   # Tortie static frames (incl. sleeping / alert fallbacks)
│       └── custom/
│           ├── manifest.json      # Paper-Doll archetypes, poses, layer map
│           ├── README.md          # Layer-pack authoring spec
│           ├── cat/               # sleeping/, sitting/, alert/, happy/ layer PNGs
│           ├── dog-pointy/
│           ├── dog-floppy/
│           └── dog-fluffy/
├── scripts/
│   ├── make-icons.py              # Generates PWA icon assets
│   └── node-env.d.ts
├── src/
│   ├── main.tsx                   # Entry, font imports, PWA registration
│   ├── App.tsx                    # Root state, tabs, view routing, mascot perch
│   ├── App.css
│   ├── components/
│   │   ├── layout/                # BookletHeader, ManilaTabs, Notice, ErrorBoundary
│   │   ├── today/                 # BlisterDoseCard, TodayStrip, PetSection, VaccineDue, careSummary
│   │   ├── meds/                  # MedicationsView
│   │   ├── vaccines/              # VaccineBooklet
│   │   ├── weight/                # WeightLogView, WeightScrubberChart, useWeightEntry
│   │   ├── passport/              # PetPassportView
│   │   ├── pet/                   # AddPetMenu, PetFormFields, PetMascotCustomizer, petPhoto, usePetForm
│   │   ├── quickadd/              # QuickAddDrawer, MedForm, VaccineForm, WeightForm, fields
│   │   ├── print/                 # VetSummaryPrint (print-only Vet / Sitter Summary)
│   │   ├── settings/              # SettingsDrawer (units, nap mode, backup, Danger Zone)
│   │   ├── TortieMascot.tsx       # Official tortie mascot (GIF/PNG, nap mode)
│   │   ├── CustomPetMascot.tsx    # Paper-Doll layered mascot renderer
│   │   ├── PaperDollAccents.tsx   # Looping accents, disabled for nap/reduced motion
│   ├── db/
│   │   ├── database.ts            # Dexie schema + persistent storage request
│   │   └── hooks.ts               # Live queries, CRUD, dose logging, atomic wipe
│   ├── lib/
│   │   ├── schedule.ts            # Status, dose slots, 60-minute grace, midnight rollover
│   │   ├── dates.ts               # Local-timezone date helpers
│   │   ├── presets.ts             # Vaccine & medication presets, frequency defaults
│   │   ├── weight.ts              # kg/lb conversion and formatting
│   │   ├── ics.ts                 # RFC 5545 care schedule export
│   │   ├── backup.ts              # Versioned backup create/parse/restore
│   │   ├── image.ts               # Client-side image compression
│   │   └── download.ts
│   ├── styles/                    # tokens.css, global.css
│   ├── types/models.ts            # Domain types (Pet, Vaccine, Medication, DoseLog, ...)
│   └── utils/                     # Manifest loader, photo color sampling, dialog/now hooks
└── tests/
    ├── unit/                      # backup, dates, db, ics, image, mascot, presets, schedule, weight
    └── e2e/                       # care, dialogs, errors, export, layout, motion, offline, pets, polish, regressions, touch, weight
```

## Scripts & Quality Checks

| Script | Command | What it does |
| --- | --- | --- |
| `npm run dev` | `vite` | Start the dev server |
| `npm run build` | `npm run typecheck && vite build && find dist ... -delete` | Typecheck, produce the production bundle in `dist/`, strip `.DS_Store` and `*.md` |
| `npm run preview` | `vite preview` | Serve the built `dist/` locally |
| `npm run typecheck` | `tsc -p tsconfig.app.json && tsc -p tsconfig.node.json` | Strict typecheck of app and config code |
| `npm test` | `vitest run` | Unit tests in `tests/unit` (Node + `fake-indexeddb`) |
| `npm run test:e2e` | `playwright test` | Desktop + mobile Playwright suite against `npm run preview` on port `4199` |

`npm run test:e2e` starts the preview server itself, so run `npm run build` first on a fresh checkout. The suite blocks service workers during E2E runs and covers offline/PWA behavior explicitly via `tests/e2e/offline.spec.ts`.

## Deployment & Notes

- **Static hosting** — `npm run build` emits a fully static `dist/` folder. Deploy it to Vercel, Netlify, Cloudflare Pages, GitHub Pages, or any static host. The PWA manifest uses `start_url: "/"` and `scope: "/"` with a navigation fallback to `/index.html`, so serve the site from the domain root (no custom server or rewrites are required for root hosting).
- **Privacy** — All pets, doses, vaccines, weights, photos, and settings stay in the browser's IndexedDB on the device. Nothing is uploaded. Backups are JSON files you download and restore yourself; clearing site data removes the booklet, so export a backup before wiping browser storage.
- **Clinical disclaimer** — Pet Booklet is a personal record-keeping aid, not veterinary medical advice. Vaccine intervals and medication presets are generic defaults; follow your veterinarian's guidance for your pet. Built-in summary and `.ics` exports are provided for convenience and do not replace official clinic records.
- **License** — No `LICENSE` file is currently included in this repository, so all rights are reserved by default. Add a license file before redistributing or reusing the code.

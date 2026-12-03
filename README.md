# Black Death City Manager

A mobile-first, offline-capable Progressive Web App (PWA) for **Black Death City v1.11** — covering warband creation, live battle tracking, 7-step campaign aftermath management, rules reference, and optional Google Drive backup sync.

- **Live production URL:** `https://bdc.palanka.org`
- **Repository:** `https://github.com/davidrosillo/black-death-city-manager`
- **Tech stack:** React 18, TypeScript (strict), Vite 5, `lucide-react`, pure CSS design tokens (light/dark/system), zero backend required.

---

## 1. Key Features

### Warband Builder & Roster (`RosterView.tsx`, `FighterEditorModal.tsx`)
- Full v1.11 ruleset data: **4 factions**, **16 origins (subfactions)**, **16 strongholds**, **24 stronghold upgrades**, **56 fighter templates**, **49 melee weapons**, **30 ranged weapons**, **5 armours**, **52 items/relics/curiosities**, **8 spell lores (48 spells)**, **56 skills**.
- Real-time warband validation (`validateWarband`) and Warband Rating (`calculateWarbandRating`).
- **Thematic name generators**:
  - Multi-word warband names tailored to each of the **16 subfactions** (`ORIGIN_WARBAND_NAME_TABLES`).
  - Faction fighter name tables (`FACTION_NAME_TABLES`) and dedicated name tables for each of the **6 Beast types** (`BEAST_NAME_TABLES`).
- **Stash & Roster management**:
  - Rename warband at any time.
  - Edit Stash silver manually (numeric input + `-10s / -5s / +5s / +10s` quick buttons).
  - Trash modal supports **Delete & Refund (100% cost)**, **Retire (move gear to Stash)**, or **Remove (lose gear)**.
  - Pending level-up tracking (`pendingAdvances`) with visual badges and in-editor `d6` advancement rolls.

### Live Battle Tracker (`BattleView.tsx`)
- Pre-battle setup: campaign rival picker (retains rival names while keeping manual current WR entry), Underdog difference calculation, 1-click random Scenario & Twist buttons.
- Active battle: round counter with **← Prev Round** undo (`roundHistory` snapshots), phase tabs (`Priority`, `Start`, `Activations`, `End Round`, `Flee Test`), Victory Marks steppers, per-fighter Life/Conditions/Reload/Misfire/Spell casting, and manual **Scenario XP** buttons (`+10 First Blood`, `+10 Escaped`, `+1 Hold Ground`, `+10 Chapel`, `+20 Hit/Hitter`, `+5 Hall`, `+1/-1`).

### Campaign & 7-Step Aftermath (`CampaignView.tsx`)
- Guided 7-step post-battle sequence: Seize Holdings & Stronghold Upgrades → Injury Rolls → Experience & Level-Ups → Exploration → Income & Holdings → Downtime (recuperation, leeches, recruitment) → Roster Rating update.

### Physical Dice & Rule Inspector (`DicePromptModal.tsx`, `RuleInspectorModal.tsx`)
- **100% physical dice support**: every dice-driven action (`d3`, `d6`, `d66`, `2d6`, starting XP, injuries, exploration, casting, miscasts, misfires, flee tests, advancements) lets players tap their physical dice results *or* click **Roll in App**.
- Clicking any Weapon Trait, Skill, Spell, or Special Rule opens a floating dialog with its full rules text.

### Offline-First PWA & Google Drive Sync (`public/sw.js`, `CloudSyncModal.tsx`)
- Runs **100% offline** after first load (all data persisted in `localStorage`).
- Installable on Android/desktop via the **Install App** button in Settings or browser menu.
- **Export / Import** modal supports **Local JSON** download/upload and **Google Drive** (`drive.file` scope via Google Identity Services).
- **Safe Drive Sync**: inspects existing Drive backups before overwriting and offers **Merge Both** (by warband `id` + `updatedAt`) or explicit **Overwrite / Replace**.

---

## 2. Project Structure

```text
.
├── index.html                      # App shell, theme-color, favicon, manifest link
├── package.json                    # Scripts: dev, build (tsc -b && vite build), preview
├── tsconfig.json                   # Strict TypeScript config
├── vite.config.ts                  # Standard Vite + React config
├── .env.production                 # Public OAuth client ID (VITE_GOOGLE_CLIENT_ID)
├── public/
│   ├── app-logo-120.png            # 120x120 favicon / Google OAuth branding logo
│   ├── icon-192.png                # 192x192 PWA icon
│   ├── icon-512.png                # 512x512 PWA icon
│   ├── manifest.webmanifest        # PWA manifest (standalone, portrait-primary)
│   ├── sw.js                       # Service Worker (network-first HTML, cache-first assets, network-only external)
│   ├── privacy.html                # Static privacy policy (/privacy)
│   └── terms.html                  # Static terms of service (/terms)
└── src/
    ├── main.tsx                    # React mount + Service Worker registration
    ├── App.tsx                     # Root state, header, bottom/top nav, Settings & Install prompt
    ├── i18n/index.tsx              # i18n provider ('en' default, 'es' scaffold)
    ├── types/game.ts               # Core TypeScript domain models
    ├── styles/app.css              # Mobile-first CSS tokens & responsive layout
    ├── data/
    │   ├── factions.ts             # Factions, Origins, Strongholds, Upgrades, Fighters, Name Tables
    │   ├── wargear.ts              # Weapons, Armours, Items, Weapon Traits
    │   ├── spellsAndSkills.ts      # 8 Spell Lores & 56 Skills
    │   └── campaignAndScenarios.ts # Scenarios, Holdings, Injury/Exploration/Curiosity/Relic tables
    ├── utils/
    │   ├── rulesEngine.ts          # Cost/WR math, validation, name generators, dice helpers
    │   ├── storage.ts              # localStorage persistence & migration
    │   └── cloudSync.ts            # Google Identity Services + Drive API v3 + warband merge
    └── components/
        ├── RosterView.tsx
        ├── FighterEditorModal.tsx
        ├── BattleView.tsx
        ├── CampaignView.tsx
        ├── ReferenceView.tsx
        ├── CloudSyncModal.tsx
        ├── DicePromptModal.tsx
        ├── DiceTrayModal.tsx
        ├── RuleInspectorModal.tsx
        └── ModalDialog.tsx
```

---

## 3. Local Development & Build

### Prerequisites
- **Node.js >= 20** (tested on Node 22) and `npm`.

### Commands
```bash
npm install
npm run dev      # Start Vite dev server
npm run build    # Typecheck (tsc -b) + production bundle into dist/
npm run preview  # Preview dist/ locally
```

The build output in `dist/` is **100% static** (HTML, JS, CSS, PNGs, `manifest.webmanifest`, `sw.js`). No Node.js server is required in production.

---

## 4. Google Drive OAuth Configuration (Optional)

Google Drive sync uses client-side OAuth 2.0 via Google Identity Services (`drive.file` scope). No backend or Client Secret is used.

1. Set the public Client ID in `.env.production` (or pass it as a build-time environment variable):
   ```env
   VITE_GOOGLE_CLIENT_ID=<your-google-oauth-web-client-id>.apps.googleusercontent.com
   ```
   > **Security note:** Never put `CLIENT_SECRET` in `.env.production` or frontend code.
2. In **Google Cloud Console → Google Auth Platform**:
   - **Enable API:** `Google Drive API` (`drive.googleapis.com`).
   - **Clients:** add your deployment origin (e.g. `https://your-domain.com` and `http://localhost:5173` for local dev) under **Authorized JavaScript origins**.
   - **Branding:** set your authorized domain, home page (`https://your-domain.com`), privacy policy (`https://your-domain.com/privacy`), and terms (`https://your-domain.com/terms`).
   - **Audience:** add test users or publish the app.

If `VITE_GOOGLE_CLIENT_ID` is omitted at build time, the app still works normally with local JSON export/import.

---

## 5. Deployment Guide for Any Agent or Server

Because `npm run build` produces a purely static SPA in `dist/`, **any static web server or edge platform** can host it. Keep these two rules in mind for any target:
1. **HTTPS is required** for Service Workers (`sw.js`), PWA installation, and Google Identity Services (except `localhost`).
2. **SPA fallback & cache headers:**
   - Route unknown paths to `/index.html` (or serve clean URLs like `/privacy` → `/privacy.html`).
   - Serve `/sw.js` and `/index.html` with `Cache-Control: public, max-age=0, must-revalidate` so PWA updates propagate immediately.

### Option A: Cloudflare Workers Static Assets (Current Production Setup)
Deploy `dist/` with SPA handling (`not_found_handling: "single-page-application"`):
- Using **Cloudflare `cf` CLI** or **Wrangler**:
  ```bash
  npm run build
  npx wrangler deploy --assets=./dist --name=black-death-city --compatibility-date=2026-11-27
  ```
  (Set `assets.not_found_handling = "single-page-application"` in `wrangler.jsonc` / `cloudflare.config.ts` if managing config in-repo.)
- Or via the **Cloudflare Direct Upload REST API**:
  1. `POST /accounts/{account_id}/workers/scripts/{name}/assets-upload-session` with the SHA-256 (first 32 hex chars) + byte size manifest of `dist/`.
  2. `POST /accounts/{account_id}/workers/assets/upload?base64=true` with the returned upload JWT.
  3. `PUT /accounts/{account_id}/workers/scripts/{name}` with `metadata.assets = { jwt: completionJwt, config: { not_found_handling: "single-page-application" } }`.
  4. Attach a Custom Domain via `PUT /accounts/{account_id}/workers/domains`.

### Option B: Cloudflare Pages / Vercel / Netlify
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Environment variable:** `VITE_GOOGLE_CLIENT_ID` (if using Google Drive sync)
- Ensure SPA fallback rewrite (`/* -> /index.html`) is enabled if adding client-side routes.

### Option C: Nginx / VPS / Docker
Build `dist/` and copy it to `/var/www/bdc` (or mount into `nginx:alpine`):

```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.example;

    root /var/www/bdc;
    index index.html;

    # Never cache service worker or entry HTML
    location ~* ^/(index\.html|sw\.js)$ {
        add_header Cache-Control "no-cache, must-revalidate";
    }

    # Long cache for hashed Vite assets
    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # Clean URLs for /privacy and /terms + SPA fallback
    location / {
        try_files $uri $uri.html $uri/ /index.html;
    }
}
```

### Option D: Caddy
```caddyfile
your-domain.example {
    root * /var/www/bdc
    encode gzip zstd
    try_files {path} {path}.html /index.html
    file_server
}
```

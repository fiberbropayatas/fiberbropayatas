# FiberBro website

Static marketing site for **FiberBro Internet Communication Services Corp.** — fiber internet exclusive to **Payatas, Quezon City, Philippines**.

Built for **Cloudflare Pages** (free): plain HTML, CSS, and vanilla JS. A copy script publishes only the public site.

## Live URL (placeholder)

- Planned: `https://fiberbro.pages.dev`
- Custom domain: add later in Cloudflare (e.g. `.ph` or `.com`)

## Plans (current)

| Plan  | Speed        | Monthly   | Installation      |
|-------|--------------|-----------|-------------------|
| Basic | 75–150 Mbps  | ₱1,000/mo | ₱1,000 one-time   |
| Plus  | 150–200 Mbps | ₱1,200/mo | ₱1,000 one-time   |
| Max   | 200–300 Mbps | ₱1,400/mo | ₱1,000 one-time   |

- Plus is marked **Most Popular**.
- Installation fee is shown on every plan card, under the plans section, and on the inquiry form (also sent as a hidden form field `installation_fee`).
- All three plans include **unlimited data** (no caps). Feature bullets live in `assets/js/main.js` → `PLANS`.

## Deploy to Cloudflare Pages

Pages must publish `dist/`, not the repository root. `scripts/publish-site.sh` copies the public site into `dist/` and leaves out `supabase/`, `README.md`, `admin/SETUP.md`, and this script. `/functions` stays at the repository root (Pages compiles it separately; it must not be copied into `dist/`).

For the existing project: Workers & Pages → the Pages project → **Settings → Builds**:

- **Root directory:** `/` (repository root). Do not set this to `dist`, or Pages will not find `/functions`.
- **Framework preset:** None
- **Build command:** `bash scripts/publish-site.sh`
- **Build output directory:** `dist`

Both the build command and the output directory have to change. An empty build command with output `/` uploads the whole repo, including the SQL and internal docs. Do not add a Wrangler config file to set the output directory: once a Wrangler file contains `pages_build_output_dir`, it becomes the source of truth and can replace the dashboard settings, including bindings.

Save, then retry the deployment from `main`. A new public top-level file or folder has to be added to the copy list in `scripts/publish-site.sh` or it will not be published. Files inside the copied folders (`assets/`, `admin/`, `login/`, and the other page folders) are included automatically, except `admin/SETUP.md`.

CSS and JS are linked with a `?v=` query (`styles.css?v=20261207b`, `main.js?v=20261207b`) in `index.html`, `privacy.html`, `404.html`, and `login/index.html`. Customers sign in at `/login/`. Old `/pay/` links redirect there. Bump that `v=` value on every CSS or JS change so returning visitors pick up the new files. Images stay long-cached; `/assets/css/*` and `/assets/js/*` use a short `Cache-Control` in `_headers`.

## Inquiry form

Submissions are posted as JSON to a Google Apps Script web app, which appends each inquiry to a Google Sheet under the company's Google account:

`https://script.google.com/macros/s/AKfycbwY9a5oRCCG_ztClnLn6Ku4N1fawzALZQV2_Q4sDhUvzRsw-Ha6EFGnObvB1Zu9SpQLBA/exec`

The handler is in `assets/js/main.js`. The form `action` points at the same endpoint so a no-JavaScript submit still POSTs somewhere useful.

When `admin/config.js` has a real Supabase URL and anon key, the same submission also inserts an Inquiry-stage customer. A Supabase failure does not affect the Sheet. Setup is in `admin/SETUP.md`. The internal portal is `/admin/` and is disallowed in `robots.txt`.

## What to configure after deploy

### 1. Plans / prices / features

Edit the single `PLANS` array and `INSTALLATION_FEE` at the top of:

`assets/js/main.js`

Plan cards are generated from that block. The registration form lists the same three speeds and monthly prices.

### 2. Logo assets

The real logo PNG is already in place:

- `assets/img/fiberbro-logo.png` / `.webp` — hero / full
- `assets/img/fiberbro-logo-header.png` / `.webp` — sticky header
- `assets/img/favicon*.png`, `favicon.svg`, `apple-touch-icon.png`
- `assets/img/og-image.png` / `.webp`
- `assets/img/fiberbro-logo.svg` — SVG wordmark fallback only

HTML uses `<picture>` with WebP + PNG fallback.

### 3. Coverage list

The public coverage line says FiberBro serves Payatas, Quezon City and asks unsure visitors to send a landmark. When streets and sitios are confirmed, add them in the Coverage section of `index.html`, where an HTML comment marks the list.

### 4. Privacy Notice

`privacy.html` matches the inquiry form, including required and optional fields, the Google Apps Script submission, and the ID photo stored in Supabase. The public URL is `/privacy`. An HTML comment asks for a legal review. No NPC registration numbers are invented.

## Local preview

Preview the files Pages publishes:

```bash
bash scripts/publish-site.sh
python3 -m http.server 8080 --directory dist
```

Open `http://localhost:8080`.

## Contact

- Email: fiberbropayatas@gmail.com
- Phone: (02) 8705 7018
- Facebook: https://www.facebook.com/profile.php?id=61577582228001
- Messenger: https://m.me/721922910999905
- Area: Payatas, Quezon City only

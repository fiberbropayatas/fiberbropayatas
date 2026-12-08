#!/bin/sh
# Copy the public site into dist/ for Cloudflare Pages.
# Pages Functions stay in /functions at the repository root and are not copied.
set -eu
cd "$(dirname "$0")/.."

out="dist"
rm -rf "$out"
mkdir -p "$out"

for path in \
  index.html \
  privacy.html \
  404.html \
  favicon.ico \
  robots.txt \
  sitemap.xml \
  _headers \
  _redirects \
  assets \
  login \
  portal \
  admin \
  tech \
  kiosk \
  investor
do
  cp -a "$path" "$out/"
done

rm -f "$out/admin/SETUP.md"

if [ -e "$out/README.md" ] || [ -e "$out/admin/SETUP.md" ] || [ -d "$out/supabase" ] || [ -d "$out/functions" ] || [ -d "$out/scripts" ]; then
  echo "publish-site: internal files were copied into $out" >&2
  exit 1
fi

leaked=$(find "$out" \( -name '*.sql' -o -name '*.md' \) -print)
if [ -n "$leaked" ]; then
  echo "publish-site: markdown or SQL leaked into $out" >&2
  echo "$leaked" >&2
  exit 1
fi

for path in \
  index.html \
  privacy.html \
  404.html \
  favicon.ico \
  robots.txt \
  sitemap.xml \
  assets/img/fiberbro-logo-header-360.webp \
  assets/img/fiberbro-logo-640.webp \
  assets/img/fiberbro-logo-960.webp \
  _headers \
  _redirects \
  assets/css/styles.css \
  assets/js/main.js \
  login/index.html \
  portal/index.html \
  admin/index.html \
  admin/admin.js \
  admin/admin.css \
  admin/config.js \
  tech/index.html \
  kiosk/index.html \
  kiosk/kiosk.js \
  kiosk/sw.js \
  investor/index.html \
  assets/vendor/chart.umd.js \
  assets/vendor/leaflet/leaflet.js \
  assets/vendor/leaflet/leaflet.css \
  assets/vendor/leaflet/images/marker-icon.png \
  assets/vendor/leaflet.markercluster/leaflet.markercluster.js \
  assets/vendor/leaflet.markercluster/MarkerCluster.css \
  assets/vendor/leaflet.markercluster/MarkerCluster.Default.css
do
  if [ ! -e "$out/$path" ]; then
    echo "publish-site: missing $path" >&2
    exit 1
  fi
done

echo "publish-site: wrote $out"

#!/usr/bin/env bash
# FloodRoute: preflight checks + guarded shadcn/ui install. Run from your /client folder (where package.json is).
#   bash setup-shadcn.sh             -> read-only report, changes nothing
#   bash setup-shadcn.sh --install   -> installs only if every check passes
set -euo pipefail

[ -f package.json ] || { echo "Run this from the folder that contains package.json (client)."; exit 1; }

echo "== Project report =="
node -e '
const p=require("./package.json"),d={...p.dependencies,...p.devDependencies};
const v=n=>d[n]||"not installed";
console.log("react:",v("react"),"| vite:",v("vite"));
console.log("tailwindcss:",v("tailwindcss"),"| @tailwindcss/vite:",v("@tailwindcss/vite"));
console.log("lucide-react:",v("lucide-react"),"| leaflet:",v("leaflet"),"| supabase-js:",v("@supabase/supabase-js"));
console.log("react-hook-form:",v("react-hook-form"),"| zod:",v("zod"),"| sonner:",v("sonner"));
console.log("typescript:",v("typescript"));
'

TW_MAJOR=$(node -e 'const p=require("./package.json"),d={...p.dependencies,...p.devDependencies};const m=(d.tailwindcss||"").match(/\d+/);console.log(m?m[0]:"none")')
echo "Tailwind major version: $TW_MAJOR"

FAIL=0
check() { if eval "$2"; then echo "  ok    $1"; else echo "  FAIL  $1"; FAIL=1; fi; }

echo "== Checks =="
check "Tailwind is installed"                         '[ "$TW_MAJOR" != "none" ]'
check "git working tree is clean (commit or stash first)" '[ -z "$(git status --porcelain 2>/dev/null)" ]'
check "jsconfig.json or tsconfig.json defines the @ alias" 'grep -qs "\"@/\*\"" jsconfig.json tsconfig.json tsconfig.app.json'
check "vite.config defines the @ alias"               'grep -qsE "alias|\"@\"|'"'"'@'"'"'" vite.config.js vite.config.ts vite.config.mjs'

if [ "${1:-}" != "--install" ]; then
  echo; echo "Report only. Fix any FAIL lines, then run: bash setup-shadcn.sh --install"; exit $FAIL
fi
[ $FAIL -eq 0 ] || { echo "Not installing: fix the FAIL lines above first."; exit 1; }

if [ ! -f components.json ]; then
  echo "== shadcn init (answer the prompts: JavaScript / no TypeScript, keep your existing CSS file) =="
  npx shadcn@latest init
fi

echo "== Adding components (existing files are never overwritten without asking) =="
npx shadcn@latest add button card badge input textarea label select form dialog sheet dropdown-menu table tabs sonner separator skeleton

npm ls lucide-react >/dev/null 2>&1 || npm install lucide-react
npm install @fontsource/hind-siliguri
echo "Done. Next: copy src/ files, import floodroute-theme.css, wrap the app in <PrefsProvider>. See README.md."

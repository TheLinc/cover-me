#!/usr/bin/env bash
# usage: variant.sh <label> <guard|noguard> <throw|ok> <session index>
set -u
S="C:/Users/Lincoln/AppData/Local/Temp/claude/fa71bdf2d9e9d710/c9760eda-f066-405a-8c1b-c1191a60ba24/scratchpad"
cd /f/worktrees/cover-me/feat-397-letter-gap-not-e47f2ffa4559d9f7
G=backend/supabase/functions/generate/index.ts
F=backend/supabase/functions/_shared/letter-gaps.ts
if [ "$2" = guard ]; then cp "$S/compat/generate-guarded.ts" $G; else git show HEAD:$G > $G; fi
git checkout -q $F
if [ "$3" = throw ]; then
  node -e "const fs=require('fs');let s=fs.readFileSync('$F','utf8');const t=s.replace(/(export function letterGaps\([^\n]*\{\r?\n)/, '\$1  throw new Error(\"forced failure for the #397 guard check\")\n');if(t===s)throw new Error('forced failure not applied');fs.writeFileSync('$F',t)"
fi
docker stop supabase_edge_runtime_cover-me-397 >/dev/null 2>&1; docker rm supabase_edge_runtime_cover-me-397 >/dev/null 2>&1
cd backend
node node_modules/supabase/dist/supabase.js functions serve --env-file "$S/proof.env" > "$S/compat/serve-$1.log" 2>&1 &
SERVE=$!
for i in $(seq 1 60); do grep -q "Serving functions" "$S/compat/serve-$1.log" && break; sleep 2; done
sleep 5
node "$S/compat/direct.mjs" "$S/compat/users.json" "$S/walk/pm-job.json" "$1" "$4"
grep -c "Letter gaps error" "$S/compat/serve-$1.log" | sed "s/^/[$1] 'Letter gaps error' log lines: /"
kill $SERVE 2>/dev/null; taskkill //PID $SERVE //T //F >/dev/null 2>&1
docker stop supabase_edge_runtime_cover-me-397 >/dev/null 2>&1; docker rm supabase_edge_runtime_cover-me-397 >/dev/null 2>&1
cd ..
cp "$S/compat/generate-guarded.ts" $G
git checkout -q $F

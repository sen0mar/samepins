#!/bin/sh
# PostToolUse (Edit|Write): format the edited file with Prettier once the repo has it. Never blocks.
file=$(python3 -c 'import json,sys; print(json.load(sys.stdin).get("tool_input",{}).get("file_path",""))' 2>/dev/null)
prettier="$CLAUDE_PROJECT_DIR/node_modules/.bin/prettier"
[ -n "$file" ] && [ -f "$file" ] && [ -x "$prettier" ] || exit 0
"$prettier" --write --ignore-unknown --log-level=warn "$file" >/dev/null 2>&1
exit 0

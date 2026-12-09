#!/bin/bash

# 🚫 Kill any leftover frontBuilder.sh
pkill -f frontBuilder.sh 2>/dev/null || true

# 🚫 Check if port 4000 is in use
if lsof -i :4000 >/dev/null; then
  echo "❌ Port 4000 already in use. Please free it first."
  exit 1
fi

# 🔥 Start frontend builder
./scripts/frontBuilder.sh &
front_pid=$!

# 🔥 Start Node server
NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
nvm use

# 🧹 Prettify the project
echo "✨ Running Prettier to format the code..."
npx prettier --write .

# 🛠 Then start Node
node --env-file=.env --experimental-strip-types --watch index.ts &
node_pid=$!

# 🛡 Trap Ctrl+C
trap "echo '⛔ Caught Ctrl+C'; kill_if_running $front_pid; kill_if_running $node_pid; exit" SIGINT

# 🛡 Helper function
kill_if_running() {
  local pid=$1
  if kill -0 "$pid" 2>/dev/null; then
    echo "🔪 Killing PID $pid"
    kill "$pid"
  fi
}

# 🕓 Wait for any process to exit
wait -n


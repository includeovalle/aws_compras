#!/bin/bash

# Set up environment
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

FOLDER="frontend"

# Ensure inotifywait is installed
if ! command -v inotifywait &> /dev/null; then
  echo "❌ Error: inotify-tools is not installed."
  exit 1
fi

# Ensure folder exists
if [ ! -d "$FOLDER" ]; then
  echo "❌ Error: Folder '$FOLDER' does not exist."
  exit 1
fi

echo "📂 Monitoring '$FOLDER' with inotifywait..."

# 🛑 No background fork, stay in foreground
while true; do
  inotifywait -r -e modify,create,delete "$FOLDER"
  echo "$(date '+%Y-%m-%d %H:%M:%S') 🚀 Changes detected, rebuilding frontend..."
  (cd "$FOLDER" && nvm use && npm run build)
  # Inject templates after Vite builds
  ./scripts/templateInjector.sh
done


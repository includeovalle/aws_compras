#!/bin/bash
set -e

# Set up environment
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

# Clean temp build folder if it exists
rm -rf temp_build

clear
# Copy project to temp_build (excluding dist, node_modules, .git)
echo "📦 Copying project to temp_build..."
rsync -a --exclude=node_modules --exclude=dist --exclude=.git --exclude=frontend ./ temp_build/

# Rewrite .ts to .js in import paths inside temp_build
echo "🔄 Rewriting all .ts imports to .js..."
find temp_build -type f \( -name "*.ts" -o -name "*.js" \) -exec sed -i 's/\.ts\(["'\'']\)/.js\1/g' {} +

# Build frontend

echo "🌐 Building frontend..."
pwd
cd frontend
nvm use
npm install
npm run build
cd ..
./scripts/templateInjector.sh

# Build backend from temp_build
echo "🛠 Compiling backend..."
pwd
echo "🛠 Patching .ts extensions in package.json..."
sed -i 's/\.ts/\.js/g' temp_build/package.json
cd temp_build
pwd
nvm use
npm install
npm run build
pwd
ls -la
echo "LEAVIN BE"
cd ..

# After running npm run build inside temp_build
echo "📦 Copying package.json to dist for import maps..."
cp temp_build/package.json temp_build/dist/package.json
# Copy frontend dist to backend dist
echo "📁 Copying frontend to compiled dist..."
mkdir -p temp_build/dist/frontend/dist
rsync -a frontend/dist/ temp_build/dist/frontend/dist

# 🚀 Run server from built output
echo "🚀 Running server..."
node --env-file=.env temp_build/dist/index.js

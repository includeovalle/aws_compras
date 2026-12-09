#!/bin/bash
echo "using NODE VERSION"
# 🔥 Start Node server
NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

nvm use

echo "Generating DB"
npm run db:generate 
echo "DB properly generated"


echo "Pushing changes to DB"
npm run db:push 

echo "Done"


# echo "Generating views and granting permisions"
# npm run db:views
# echo "Done"
#

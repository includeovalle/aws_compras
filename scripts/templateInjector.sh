#!/bin/bash

TEMPLATE_FILE="frontend/templates.html"
DIST_FOLDER="frontend/dist"

if [[ ! -f "$TEMPLATE_FILE" ]]; then
  echo "❌ templates.html not found at $TEMPLATE_FILE"
  exit 1
fi

# Find all .html files in dist/ (not inside assets)
HTML_FILES=$(find "$DIST_FOLDER" -type f -name "*.html")

# Run up to 3 passes for nested template injections
for pass in {1..3}; do
  echo "🔁 Pass $pass of injection..."
  
  for PAGE_FILE in $HTML_FILES; do
    echo "🧩 Injecting templates into $PAGE_FILE..."
    
    grep -o '<!--INJECT:[^>]*-->' "$PAGE_FILE" | while read -r marker; do
      
      # =========================================================
      # SLOT INJECTION
      # =========================================================

      if echo "$marker" | grep -q "slot="; then

        TEMPLATE_ID=$(echo "$marker" |
          sed -E 's/<!--INJECT:([^ >]+).*-->/\1/')

        # -------------------------------------------------------
        # Obtener los nombres de los slots
        #
        # slot=['middle__button']
        # slot=['header','middle__button']
        # -------------------------------------------------------

        SLOT_LIST=$(echo "$marker" |
          sed -E 's/.*slot=\[([^]]*)\].*/\1/' |
          sed "s/[\"']//g")

        # -------------------------------------------------------
        # Extraer template exactamente igual que el injector
        # original.
        # -------------------------------------------------------

        TEMPLATE_CONTENT=$(sed -n \
          "/<!-- START:$TEMPLATE_ID -->/,/<!-- END:$TEMPLATE_ID -->/p" \
          "$TEMPLATE_FILE" |
          sed '/<!-- START:/d; /<!-- END:/d')

        if [[ -z "$TEMPLATE_CONTENT" ]]; then
          echo "  ⚠️ No template found for ID: $TEMPLATE_ID"
          continue
        fi

        # -------------------------------------------------------
        # Extraer contenido entre:
        #
        # <!--INJECT:...-->
        #
        # y
        #
        # <!--ENDINJECTION:...-->
        #
        # El contenido se conserva tal cual.
        # -------------------------------------------------------

        INJECTION_CONTENT=$(awk \
          -v start="$marker" \
          -v end="<!--ENDINJECTION:$TEMPLATE_ID-->" '
          index($0, start) {
            capture = 1
            next
          }

          capture && index($0, end) {
            capture = 0
            exit
          }

          capture {
            print
          }
        ' "$PAGE_FILE")

        if [[ -z "$INJECTION_CONTENT" ]]; then
          echo "  ⚠️ No injection content found for ID: $TEMPLATE_ID"
          continue
        fi

        # -------------------------------------------------------
        # Procesar cada slot
        # -------------------------------------------------------

        IFS=',' read -ra SLOTS <<< "$SLOT_LIST"

        for SLOT in "${SLOTS[@]}"; do

          SLOT=$(echo "$SLOT" | xargs)

          [[ -z "$SLOT" ]] && continue

          SLOT_MARKER="<!-- SLOT:$SLOT -->"

          # -----------------------------------------------------
          # Creamos un archivo temporal para poder insertar
          # contenido multilínea sin que awk destruya el HTML.
          # -----------------------------------------------------

          SLOT_FILE=$(mktemp)

          printf '%s\n' "$INJECTION_CONTENT" > "$SLOT_FILE"

          awk \
            -v marker="$SLOT_MARKER" \
            -v slotFile="$SLOT_FILE" '
            BEGIN {
              replacement = ""

              while ((getline line < slotFile) > 0) {
                replacement = replacement line "\n"
              }

              close(slotFile)
            }

            {
              if (index($0, marker)) {
                sub(marker, replacement)
              }

              print
            }
          ' <<< "$TEMPLATE_CONTENT" > "$TEMPLATE_FILE.tmp"

          TEMPLATE_CONTENT=$(cat "$TEMPLATE_FILE.tmp")

          rm -f "$TEMPLATE_FILE.tmp"
          rm -f "$SLOT_FILE"

          echo "  🧩 Slot injected: $TEMPLATE_ID → $SLOT"

        done

        # -------------------------------------------------------
        # Ahora reemplazamos SOLO el bloque INJECTION.
        #
        # Todo lo demás del archivo se conserva.
        # -------------------------------------------------------

        awk \
          -v start="$marker" \
          -v end="<!--ENDINJECTION:$TEMPLATE_ID-->" \
          -v replacement="$TEMPLATE_CONTENT" '
          BEGIN {
            inside = 0
          }

          {
            if (!inside && index($0, start)) {
              print replacement
              inside = 1
              next
            }

            if (inside) {
              if (index($0, end)) {
                inside = 0
              }

              next
            }

            print
          }
        ' "$PAGE_FILE" > "$PAGE_FILE.tmp" && mv "$PAGE_FILE.tmp" "$PAGE_FILE"

        echo "  🧩 Injected slots: $TEMPLATE_ID"

        continue
      fi
      
      
      # =========================================================
      # TU CÓDIGO ORIGINAL — NO TOCAR
      # =========================================================
      
      TEMPLATE_ID=$(echo "$marker" | sed -E 's/<!--INJECT:([^>]*)-->/\1/')
      
      # Extract and clean template (removes START/END comment lines)
      TEMPLATE_CONTENT=$(sed -n "/<!-- START:$TEMPLATE_ID -->/,/<!-- END:$TEMPLATE_ID -->/p" "$TEMPLATE_FILE" | \
        sed '/<!-- START:/d; /<!-- END:/d')
      
      if [[ -z "$TEMPLATE_CONTENT" ]]; then
        echo "  ⚠️ No template found for ID: $TEMPLATE_ID"
        continue
      fi
      
      # Inject template content in place of marker
      awk -v marker="$marker" -v content="$TEMPLATE_CONTENT" '
      BEGIN { RS=""; ORS=""; }
      { gsub(marker, content); print }
      ' "$PAGE_FILE" > "$PAGE_FILE.tmp" && mv "$PAGE_FILE.tmp" "$PAGE_FILE"
      
      echo "  💉 Injected: $TEMPLATE_ID"
    done
    
    echo "✅ Done: $PAGE_FILE"
  done
done


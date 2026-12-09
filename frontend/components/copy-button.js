/*
El componente web <copy-button> permite clonar dinámicamente bloques de formulario dentro de un contenedor, asegurando que los IDs, nombres, etiquetas y atributos internos se actualicen de forma única y coherente. Además, limpia los valores de los inputs en cada clon para que el usuario empiece con campos vacíos.

ID del contenedor donde se insertarán los clones.
Ejemplo: idcontainer="preguntas-container"

idtarget  
ID del bloque base que se clonará.
Ejemplo: idtarget="set-preguntas-1"

Slots
slot="button"  
El botón que dispara la acción de clonado debe declararse dentro del componente con este slot.
Ejemplo:
<copy-button idcontainer="preguntas-container" idtarget="set-preguntas-1">
  <button slot="button">Agregar pregunta</button>
</copy-button>

*/

export default class CopyButton extends HTMLElement {
  constructor() {
    super();
  }

  connectedCallback() {
    const idContainer = this.getAttribute("idcontainer");
    const idTarget = this.getAttribute("idtarget");

    const button = this.querySelector('[slot="button"]');
    if (!button) {
      console.error("[WC] No se encontró un botón con slot='button'");
      return;
    }

    // Prefijo obtenido desde el idTarget
    // Ej:
    // set-preguntas-1 -> set-preguntas
    // pregunta-1 -> pregunta
    // bloque-extra-1 -> bloque-extra
    const targetPrefix = idTarget.replace(/-\d+$/, "");

    // Escapar caracteres especiales para usar el prefijo en RegExp
    const escapedPrefix = targetPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    // Limpia el prefijo e índice anteriores
    // Ej:
    // set-preguntas-3-pregunta -> pregunta
    // bloque-extra-8-email -> email
    const cleanIdName = (value) => {
      return value.replace(new RegExp(`^${escapedPrefix}-\\d+-`), "");
    };

    button.addEventListener("click", () => {
      const container = document.getElementById(idContainer);
      const elementToCopy = document.getElementById(idTarget);

      if (!container || !elementToCopy) {
        console.error("[WC] No se encontró container o elementToCopy");
        return;
      }

      const ids = Array.from(container.children)
        .map((el) => el.id)
        .filter((id) => new RegExp(`^${escapedPrefix}-\\d+$`).test(id))
        .map((id) => parseInt(id.match(/-(\d+)$/)[1], 10));

      const nextIndex = ids.length ? Math.max(...ids) + 1 : 1;

      // Clonar bloque
      const clone = elementToCopy.cloneNode(true);
      clone.style.display = "block";
      clone.id = `${targetPrefix}-${nextIndex}`;

      // Actualizar IDs, names y labels
      clone.querySelectorAll("input, select, textarea, label").forEach((el) => {
        if (el.id) {
          const baseId = cleanIdName(el.id);
          el.id = `${clone.id}-${baseId}`;
        }

        if (el.name) {
          const baseName = cleanIdName(el.name);
          el.name = `${clone.id}-${baseName}`;
        }

        if (el.htmlFor) {
          const baseFor = cleanIdName(el.htmlFor);
          el.htmlFor = `${clone.id}-${baseFor}`;
        }
      });

      // Limpiar valores
      clone.querySelectorAll("input, textarea, select").forEach((el) => {
        if (el.tagName.toLowerCase() === "select") {
          el.selectedIndex = 0;
        } else if (el.type === "checkbox" || el.type === "radio") {
          el.checked = false;
        } else {
          el.value = "";
        }
      });

      // Actualizar async-if internos
      clone.querySelectorAll("async-if").forEach((el) => {
        const oldParam = el.getAttribute("urlParam");

        if (oldParam) {
          const baseParam = cleanIdName(oldParam);
          el.setAttribute("urlParam", `${clone.id}-${baseParam}`);
        }
      });

      // Actualizar botones internos
      clone.querySelectorAll("button.cta").forEach((btn) => {
        if (btn.id) {
          const baseBtnId = cleanIdName(btn.id);
          btn.id = `${clone.id}-${baseBtnId}`;
        }
      });

      // Insertar antes del contenedor del botón
      const buttonContainer = container.querySelector(
        'div[data-button="container"]',
      );

      if (buttonContainer) {
        container.insertBefore(clone, buttonContainer);
      } else {
        container.appendChild(clone);
      }
    });
  }
}

customElements.define("copy-button", CopyButton);

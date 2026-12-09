/*
  <input-to-params>

  Ejemplo:

  <input-to-params prefilled="temp_1">
    <input id="respuesta_1">
  </input-to-params>

  Flujo:

  temp_1
     ↓
  respuesta_1
     ↓
  usuario modifica respuesta_1
     ↓
  respuesta_1 controla su propio valor

  "prefilled" solamente sirve para inicializar el input.
  Una vez aplicado, NO vuelve a sobrescribirlo.
*/

export default class InputToParams extends HTMLElement {
  constructor() {
    super();

    this._input = null;
    this._debounceTimer = null;
    this._urlChangeHandler = null;

    // Indica que el valor de prefilled ya fue utilizado.
    this._prefilledApplied = false;
  }

  connectedCallback() {
    this._input = this.querySelector("input, select, textarea, button");

    if (!this._input) return;

    const isButton = this._input.tagName === "BUTTON";

    // --------------------------------------------------
    // Eventos
    // --------------------------------------------------

    if (isButton) {
      this._input.addEventListener("click", () => {
        this.updateUrlFromInput();
      });
    } else {
      const eventName = this._input.tagName === "SELECT" ? "change" : "input";

      this._input.addEventListener(eventName, () => {
        clearTimeout(this._debounceTimer);

        this._debounceTimer = setTimeout(() => {
          this.updateUrlFromInput();
        }, 400);
      });
    }

    // --------------------------------------------------
    // URL change
    // --------------------------------------------------

    this._urlChangeHandler = () => {
      this.syncInputFromUrl();
    };

    window.addEventListener("urlchange", this._urlChangeHandler);

    // --------------------------------------------------
    // Inicialización
    // --------------------------------------------------

    this.syncInputFromUrl();

    this.pushDefaultIfMissing();
  }

  disconnectedCallback() {
    clearTimeout(this._debounceTimer);

    if (this._urlChangeHandler) {
      window.removeEventListener("urlchange", this._urlChangeHandler);
    }
  }

  // ==================================================
  // Obtener valor
  // ==================================================

  getInputValue() {
    if (this._input.tagName === "BUTTON") {
      return this._input.dataset.value;
    }

    if (this._input.type === "checkbox") {
      return this._input.checked ? this._input.value || "true" : null;
    }

    return this._input.value;
  }

  // ==================================================
  // Asignar valor
  // ==================================================

  setInputValue(value) {
    if (value === null || value === undefined) {
      return;
    }

    // BUTTON
    if (this._input.tagName === "BUTTON") {
      const myValue = this._input.dataset.value;

      if (myValue === value) {
        this._input.classList.add("active");
      } else {
        this._input.classList.remove("active");
      }

      return;
    }

    // CHECKBOX
    if (this._input.type === "checkbox") {
      this._input.checked = value !== "false";

      return;
    }

    // SELECT
    if (this._input.tagName === "SELECT") {
      const optionExists = [...this._input.options].some(
        (option) => option.value === value,
      );

      if (optionExists) {
        this._input.value = value;
      }

      return;
    }

    // INPUT / TEXTAREA
    this._input.value = value;
  }

  // ==================================================
  // Input → URL
  // ==================================================

  updateUrlFromInput() {
    const key = this._input.id;

    if (!key) return;

    const value = this.getInputValue();

    const url = new URL(window.location.href);

    const currentValue = url.searchParams.get(key);

    if (currentValue === value) {
      return;
    }

    if (value && value.trim() !== "") {
      url.searchParams.set(key, value);
    } else {
      url.searchParams.delete(key);
    }

    window.history.pushState({ id: key }, "", url);
  }

  // ==================================================
  // URL → Input
  // ==================================================

  syncInputFromUrl() {
    if (!this._input) return;

    const urlParams = new URLSearchParams(window.location.search);

    const inputKey = this._input.id;

    if (!inputKey) return;

    // ==================================================
    // 1. PREFILLED
    // ==================================================

    /*
      IMPORTANTE:

      prefilled solamente se aplica UNA VEZ.

      Ejemplo:

      ?temp_1=25

      ↓

      respuesta_1 = 25

      ↓

      ?temp_1=25&respuesta_1=25

      Después, aunque temp_1 siga existiendo,
      ya no vuelve a tocar respuesta_1.
    */

    if (!this._prefilledApplied) {
      const prefilledKey = this.getAttribute("prefilled");

      if (prefilledKey) {
        const prefilledValue = urlParams.get(prefilledKey);

        if (prefilledValue !== null) {
          // Marcar ANTES de modificar la URL
          this._prefilledApplied = true;

          // Llenar input
          this.setInputValue(prefilledValue);

          // Crear parámetro respuesta_1
          const url = new URL(window.location.href);

          url.searchParams.set(inputKey, prefilledValue);

          window.history.replaceState({ id: inputKey }, "", url);

          return;
        }
      }
    }

    // ==================================================
    // 2. PARAMETRO DEL INPUT
    // ==================================================

    if (urlParams.has(inputKey)) {
      const value = urlParams.get(inputKey);

      this.setInputValue(value);

      return;
    }

    // ==================================================
    // 3. NO HACER NADA
    // ==================================================

    /*
      Si respuesta_1 no existe en la URL
      y prefilled ya fue aplicado, significa
      que el usuario probablemente lo borró.

      NO volvemos a usar temp_1.
    */

    return;
  }

  // ==================================================
  // Default → URL
  // ==================================================

  pushDefaultIfMissing() {
    const key = this._input.id;

    if (!key) return;

    const url = new URL(window.location.href);

    // Ya existe
    if (url.searchParams.has(key)) {
      return;
    }

    /*
      Si existe prefilled, no usamos el valor
      original del HTML. syncInputFromUrl()
      se encargará de inicializarlo.
    */

    const prefilledKey = this.getAttribute("prefilled");

    if (prefilledKey && url.searchParams.has(prefilledKey)) {
      return;
    }

    const value = this.getInputValue();

    if (value && value.trim() !== "") {
      url.searchParams.set(key, value);

      window.history.replaceState({ id: key }, "", url);
    }
  }
}

customElements.define("input-to-params", InputToParams);

/*
 *
Jue 03 dic 2026 — feat: web component para poblar contenedores ancestros vía eventos
 *
 * - @params:
 * -     event: Nombre del evento a escuchar en document.
 * -     closest?: Selector CSS del ancestro objetivo resolvedo con `this.closest(...)` (por defecto "form").
 * -     info?: Lista separada por comas de campos a rellenar (ej. "'nombre','barcode','presentacion'").
 *
 * USAGE:
 * <auto-fill event="api-return" info="'nombre','barcode','presentacion'" closest="form"></auto-fill>
 *
 * NOTE: Soporta inputs de texto/número y grupos de `input[type="radio"]` (emparejando por `value`
 * y disparando `change` o `input` según corresponda). Resuelve valores y nombres con alias
 * comunes (`nombre`/`item_name`, `presentacion`/`tipo_presentacion`, `barcode`/`codigo_barras`).
 *
 */

export default class AutoFill extends HTMLElement {
  constructor() {
    super();
    this.handleEvent = this.handleEvent.bind(this);
    this.activeEventName = null;
  }

  connectedCallback() {
    this.bindListener();
  }

  disconnectedCallback() {
    this.unbindListener();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (name === "event" && oldValue !== newValue) {
      this.unbindListener();
      this.bindListener();
    }
  }

  static get observedAttributes() {
    return ["event"];
  }

  bindListener() {
    const eventName = this.getAttribute("event")?.trim();
    if (!eventName) return;

    this.activeEventName = eventName;
    document.addEventListener(this.activeEventName, this.handleEvent);
  }

  unbindListener() {
    if (!this.activeEventName) return;

    document.removeEventListener(this.activeEventName, this.handleEvent);
    this.activeEventName = null;
  }

  parseInfoFields() {
    const rawInfo = this.getAttribute("info") || "";
    return rawInfo
      .split(",")
      .map((item) => item.trim().replace(/^['"]|['"]$/g, ""))
      .filter(Boolean);
  }

  resolveValue(data, key) {
    if (!data || typeof data !== "object") return undefined;
    if (key in data) return data[key];

    const aliases = {
      nombre: ["nombre", "item_name", "name"],
      presentacion: ["presentacion", "tipo_presentacion"],
      barcode: ["barcode", "codigo_barras"],
    };

    const candidates = aliases[key] || [];
    for (const candidate of candidates) {
      if (candidate in data) return data[candidate];
    }

    return undefined;
  }

  findTargetControls(container, key) {
    const selectorNames = [key];
    if (key === "nombre") selectorNames.push("item_name");
    if (key === "presentacion") selectorNames.push("tipo_presentacion");

    for (const name of selectorNames) {
      const matches = Array.from(
        container.querySelectorAll(`[name="${CSS.escape(name)}"]`),
      );
      if (matches.length) return matches;
    }

    return [];
  }

  handleEvent(event) {
    const closestSelector = this.getAttribute("closest")?.trim() || "form";
    const targetContainer = this.closest(closestSelector);
    if (!targetContainer) return;

    const payload =
      event.detail && typeof event.detail === "object" && "data" in event.detail
        ? event.detail.data
        : event.detail;

    if (!payload || typeof payload !== "object") return;

    const fields = this.parseInfoFields();
    const fieldsToPopulate = fields.length ? fields : Object.keys(payload);

    for (const key of fieldsToPopulate) {
      const rawValue = this.resolveValue(payload, key);
      if (rawValue === undefined || rawValue === null) continue;

      const value = String(rawValue);
      const controls = this.findTargetControls(targetContainer, key);
      if (!controls.length) continue;

      const radios = controls.filter((el) => el.type === "radio");
      const matchedRadio = radios.find((radio) => radio.value === value);

      if (matchedRadio) {
        matchedRadio.checked = true;
        matchedRadio.dispatchEvent(new Event("change", { bubbles: true }));
        continue;
      }

      const fallbackInput = controls.find(
        (el) => el.type !== "radio" && el.type !== "checkbox",
      );
      if (fallbackInput) {
        fallbackInput.value = value;
        fallbackInput.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }
  }
}

customElements.define("auto-fill", AutoFill);

/*
 * Jue 03 dic 2026 — feat: web component <select-options> para poblar <select> desde endpoint o evento
 *
 * USAGE:
 * <select-options endpoint="/api/get-tiendas">
 *   <select id="place" name="place" required class="default-padding-inset">
 *     <option value="">Selecciona una tienda...</option>
 *   </select>
 * </select-options>
 */

export default class SelectOptions extends HTMLElement {
  constructor() {
    super();
    this.handleEvent = this.handleEvent.bind(this);
    this.activeEventName = null;
    this._initialized = false;
  }

  connectedCallback() {
    if (this._initialized) return;
    this._initialized = true;

    this.select = this.querySelector("select");
    if (!this.select) return;

    const firstOption = this.select.querySelector('option[value=""]');
    this.placeholderOption = firstOption ? firstOption.cloneNode(true) : null;

    this.bindListener();

    const endpoint = this.getAttribute("endpoint")?.trim();
    const eventName = this.getAttribute("event")?.trim();

    if (endpoint && !eventName) {
      this.fetchAndPopulate(endpoint);
    }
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

  getDeepValue(obj, path) {
    if (!obj || !path) return undefined;
    return path
      .replace(/\[(\w+)\]/g, ".$1")
      .split(".")
      .reduce((acc, key) => acc?.[key], obj);
  }

  extractList(source) {
    if (Array.isArray(source)) return source;
    if (!source || typeof source !== "object") return null;

    const itemsKey = this.getAttribute("items-key")?.trim();
    if (itemsKey) {
      const fromKey = this.getDeepValue(source, itemsKey);
      if (Array.isArray(fromKey)) return fromKey;
    }

    for (const key of ["stores", "tiendas", "data", "items", "results"]) {
      if (Array.isArray(source[key])) return source[key];
    }

    return null;
  }

  handleEvent(event) {
    const payload =
      event.detail && typeof event.detail === "object" && "data" in event.detail
        ? event.detail.data
        : event.detail;

    const list = this.extractList(payload);
    if (list) {
      this.renderOptions(list);
    }
  }

  async fetchAndPopulate(endpoint) {
    this.select.disabled = true;

    try {
      const response = await fetch(endpoint, {
        headers: { Accept: "application/json" },
      });

      if (!response.ok) return;

      const data = await response.json().catch(() => null);
      const list = this.extractList(data);

      if (list) {
        this.renderOptions(list);
      }
    } finally {
      this.select.disabled = false;
    }
  }

  renderOptions(items) {
    if (!Array.isArray(items) || !this.select) return;

    const valueKey = this.getAttribute("value-key")?.trim() || "nombre";
    const labelKey = this.getAttribute("label-key")?.trim() || "nombre";
    const preferredValue =
      this.getAttribute("selected")?.trim() || this.select.value || "";

    const fragment = document.createDocumentFragment();

    if (this.placeholderOption) {
      fragment.appendChild(this.placeholderOption.cloneNode(true));
    }

    for (const item of items) {
      if (!item || typeof item !== "object") continue;

      const rawVal =
        this.getDeepValue(item, valueKey) ?? item.nombre ?? item.value ?? "";
      const rawLabel =
        this.getDeepValue(item, labelKey) ??
        item.nombre ??
        item.label ??
        rawVal;

      const val = String(rawVal).trim();
      const text = String(rawLabel).trim();
      if (!val || !text) continue;

      const option = document.createElement("option");
      console.log("elva");
      console.log(val);
      option.setAttribute("value", val);
      option.value = val;
      option.textContent = text;

      if (preferredValue && option.value === preferredValue) {
        option.selected = true;
      }

      fragment.appendChild(option);
    }

    this.select.replaceChildren(fragment);

    if (preferredValue) {
      this.select.value = preferredValue;
    }

    this.select.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

customElements.define("select-options", SelectOptions);

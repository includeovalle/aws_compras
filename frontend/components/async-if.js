/*
 *
Sat Oct 12 09:14:21 PM CST 2024
Sat May  3 11:56:38 AM CST 2025
Mié 07 may 2025 18:23:51 CST
vie 30 may 2025 06:02:16 CST
Fri Jul 10 11:53:42 CST 2026
Dom 12 oct 2025 — refactor: suscripción a ProxyStore vía window.__proxyStores

* @params:
*     endpoint: Endpoint al que haremos el llamado
*     searchAttribute: Atributo que buscaremos en ese endpoint
*     storedData?: Nombre del <proxy-store>. Si no se provee (o no existe),
*                  el componente hace fetch directo (modo standalone).
*     delay?: Retraso en ms antes de verificar.
*     skipDelayIfCached?: Si es true y el dato ya está en el store, ignora el delay.

USAGE:
<async-if endpoint="/api/teams" storedData="localStore" searchAttribute="teams">
  <h2 slot="tag">Los equipos a los que perteneces</h2>
  <h2 slot="default">Aún no tienes Equipos</h2>
</async-if>

<async-if endpoint="/api/user/info" storedData="localStore" searchAttribute="role" checkValue="docente">
<async-if endpoint="/api/user/info" storedData="localStore" searchAttribute="address.city" checkValue="Oaxaca">
<async-if endpoint="/api/user/info" storedData="localStore" searchAttribute="teams.length">
<async-if endpoint="/api/user/info" storedData="localStore" searchAttribute="role" checkValue="docente,admin">
<async-if endpoint="/api/user/info" storedData="localStore" searchAttribute="role" checkValue="alumno" not="true">
  <div slot="tag">Para docentes (todos menos alumno)</div>
</async-if>

NOTE: <styles>: safely exposes spinner for customization using
::part(wrapper)
::part(spinner)
*/

export default class AsyncIf extends HTMLElement {
  static get observedAttributes() {
    return ["value"];
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._evaluateId = 0;
    this._unsubscribeStore = null;

    this.styleSheet = new CSSStyleSheet();
    this.shadowRoot.adoptedStyleSheets = [this.styleSheet];

    this.shadowRoot.innerHTML = `
<style>
:host([state="loading"]) .contents { display: none; }
@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
.spinner {
  width: 1.5rem;
  height: 1.5rem;
  border: 3px solid #ccc;
  border-top: 3px solid #000;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin: 1rem auto;
  display: none;
}
:host([state="loading"]) .spinner { display: block; }
</style>
<div class="spinner" part="spinner"></div>
<div class="contents">
  <slot name="tag"></slot>
  <slot name="default"></slot>
</div>
`;
  }

  connectedCallback() {
    this._updateHandler = () => this.evaluate();
    window.addEventListener("popstate", this._updateHandler);
    window.addEventListener("urlchange", this._updateHandler);
    this.evaluate();
  }

  disconnectedCallback() {
    window.removeEventListener("popstate", this._updateHandler);
    window.removeEventListener("urlchange", this._updateHandler);
    this._unsubscribeStore?.();
    this._unsubscribeStore = null;
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (name === "value" && oldValue !== newValue) {
      this.evaluate();
      this.propagateValueToChildren(newValue);
    }
  }

  propagateValueToChildren(val) {
    if (!val) return;

    const targets = this.querySelectorAll("[data-src]");
    targets.forEach((img) => {
      const template = img.getAttribute("data-src");
      const finalSrc = template.includes("{val}")
        ? template.replace("{val}", val)
        : val;
      img.src = finalSrc;
    });
  }

  async evaluate() {
    const evaluateId = ++this._evaluateId;

    // Cancelar suscripción previa (por si reevaluamos)
    this._unsubscribeStore?.();
    this._unsubscribeStore = null;

    const urlParam = this.getAttribute("urlParam");
    const checkValueRaw = this.getAttribute("checkValue");
    const negate = this.getAttribute("not") === "true";
    const endpoint = this.getAttribute("endpoint");
    const attrPath = this.getAttribute("searchAttribute");
    const storeName = this.getAttribute("storedData");
    const delay = Number(this.getAttribute("delay") || 0);
    const skipDelayIfCached = this.getAttribute("skipDelayIfCached") === "true";

    let valueToTest;

    // ----------------------------------------------------------
    // MODO 1: valor inyectado localmente (data-map, interactive-list)
    // ----------------------------------------------------------
    if (this.hasAttribute("value") && !endpoint && !urlParam) {
      valueToTest = this.getAttribute("value");
      return this._finish(valueToTest, checkValueRaw, negate);
    }

    // ----------------------------------------------------------
    // MODO 2: urlParam
    // ----------------------------------------------------------
    if (urlParam) {
      if (delay > 0) {
        await new Promise((r) => setTimeout(r, delay));
        if (evaluateId !== this._evaluateId) return;
      }
      const params = new URLSearchParams(window.location.search);
      valueToTest = params.get(urlParam);
      return this._finish(valueToTest, checkValueRaw, negate);
    }

    // ----------------------------------------------------------
    // MODO 3: endpoint (+ searchAttribute)
    // ----------------------------------------------------------
    if (endpoint && attrPath) {
      this.setAttribute("state", "loading");

      // --- 3a. Modo store ---
      if (storeName) {
        // Guardia: esperar a que el custom element esté definido
        if (!customElements.get("proxy-store")) {
          await customElements.whenDefined("proxy-store");
          if (evaluateId !== this._evaluateId) return;
        }

        const store = window.__proxyStores?.[storeName];
        const cached = store ? store[endpoint] : null;

        // Si ya está en memoria
        if (cached != null) {
          if (skipDelayIfCached || delay === 0) {
            const value = this.getDeepValue(cached, attrPath);
            return this._finish(value, checkValueRaw, negate);
          }
          // Hay cache pero hay delay: respetarlo antes de resolver
          await new Promise((r) => setTimeout(r, delay));
          if (evaluateId !== this._evaluateId) return;

          const fresh = window.__proxyStores?.[storeName]?.[endpoint];
          if (fresh != null) {
            const value = this.getDeepValue(fresh, attrPath);
            return this._finish(value, checkValueRaw, negate);
          }
        }

        // Si hay store pero el dato aún no llega → suscripción
        if (store && typeof store.subscribe === "function") {
          // Respetar delay antes de suscribirnos (por si justo llega)
          if (delay > 0) {
            await new Promise((r) => setTimeout(r, delay));
            if (evaluateId !== this._evaluateId) return;

            const fresh = window.__proxyStores?.[storeName]?.[endpoint];
            if (fresh != null) {
              const value = this.getDeepValue(fresh, attrPath);
              return this._finish(value, checkValueRaw, negate);
            }
          }

          this._unsubscribeStore = store.subscribe(endpoint, (data) => {
            const value = this.getDeepValue(data, attrPath);
            this._finish(value, checkValueRaw, negate);
          });
          return; // nos quedamos en loading hasta que llegue el evento
        }

        // --- 3b. Fallback: no hay store → fetch directo ---
        console.warn(
          `[async-if] Sin ProxyStore "${storeName}". Fallback a fetch directo para "${endpoint}".`,
        );
      }

      // --- 3c. Fetch directo (standalone o fallback) ---
      if (delay > 0) {
        await new Promise((r) => setTimeout(r, delay));
        if (evaluateId !== this._evaluateId) return;
      }

      try {
        const response = await fetch(endpoint);
        if (!response.ok) {
          throw new Error(`❌ ${response.status} - ${response.statusText}`);
        }
        const data = await response.json();
        valueToTest = this.getDeepValue(data, attrPath);
      } catch (err) {
        console.error("[async-if] ❌ Error loading or parsing data:", err);
        return this.render(false);
      }

      return this._finish(valueToTest, checkValueRaw, negate);
    }

    // Si no entró en ningún modo
    this.removeAttribute("state");
  }

  /**
   * Aplica la lógica de checkValue / negación / render.
   * Extraído para reutilizarlo desde los distintos modos.
   */
  _finish(valueToTest, checkValueRaw, negate) {
    let valid;

    if (checkValueRaw != null) {
      const values = checkValueRaw.split(",").map((v) => v.trim());
      valid = values.includes(String(valueToTest));
    } else {
      valid =
        Boolean(valueToTest) &&
        valueToTest !== "null" &&
        valueToTest !== "undefined";
    }

    if (negate) valid = !valid;

    this.render(valid);
  }

  getDeepValue(obj, path) {
    if (!path) return obj;

    const arrayParts = path.split(">");

    return arrayParts.reduce((acc, part) => {
      if (acc == null) return undefined;

      const cleanPart = part.replace(/^\.|\.$/g, "");

      if (Array.isArray(acc)) {
        const extracted = acc
          .map((item) => this.getDeepValue(item, cleanPart))
          .filter((val) => val !== undefined && val !== null && val !== "");
        return extracted.length > 0 ? extracted : undefined;
      }

      return cleanPart.split(".").reduce((subAcc, key) => subAcc?.[key], acc);
    }, obj);
  }

  render(isValid) {
    this.removeAttribute("state");

    const hideTag = `::slotted([slot="tag"]) { display: none !important; }`;
    const hideDefault = `::slotted([slot="default"]) { display: none !important; }`;

    this.styleSheet.replaceSync(isValid ? hideDefault : hideTag);
  }
}

customElements.define("async-if", AsyncIf);

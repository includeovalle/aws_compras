/*
  Vie 30 may 2025 06:18:02 CST
  Sun Jul 12 09:07:36 CST 2026
  Dom 12 oct 2025 — refactor: suscripción a ProxyStore vía window.__proxyStores
  Dom 20 dic 2026 — si el slot="tag" es input/textarea/select, escribe en .value
  Mié 23 dic 2026 — reacciona a eventos del ProxyStore (datos, vacío, error)

  USO:
  <async-tag endpoint="/api/user" searchAttribute="user" storedData="localStore">
    <strong slot="tag">user name</strong>
  </async-tag>

  Con input:
  <async-tag endpoint="/api/teams/get-user-team" searchAttribute="nombre">
    <input disabled type="text" slot="tag" name="oldname" id="oldname">
  </async-tag>

  Con input oculto (se llena pero nunca se muestra):
  <async-tag endpoint="/api/teams/get-user-team" searchAttribute="nombre">
    <input hidden type="text" slot="tag" name="name" id="name">
  </async-tag>

  Modos:
  - url           → lee de query params
  - storedData    → escucha los eventos del ProxyStore
                    si no hay store tras esperar → fallback a fetch
  - endpoint      → fetch directo (standalone)
*/

export default class AsyncTag extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });

    const shadow = this.shadowRoot;

    const wrapper = document.createElement("div");
    wrapper.className = "wrapper";
    wrapper.setAttribute("part", "wrapper");

    const spinner = document.createElement("div");
    spinner.className = "spinner";
    spinner.setAttribute("part", "spinner");
    spinner.hidden = true;

    const tagSlot = document.createElement("slot");
    tagSlot.name = "tag";

    const fallbackSlot = document.createElement("slot");

    wrapper.append(spinner, tagSlot, fallbackSlot);
    shadow.append(wrapper);

    const style = new CSSStyleSheet();
    style.replaceSync(`
      .wrapper { display:inline-flex; align-items:center; gap:.5rem; vertical-align:middle; line-height:1; }
      .spinner { display:inline-block; width:1.5rem; height:1.5rem; border:3px solid #f3f3f3; border-top:3px solid #999; border-radius:50%; animation:spin 1s linear infinite; box-sizing:border-box; flex-shrink:0; }
      .spinner[hidden] { display:none; }
      [hidden] { display:none !important; }
      @keyframes spin { 0%{transform:rotate(0)} 100%{transform:rotate(360deg)} }
    `);

    shadow.adoptedStyleSheets = [style];

    this._refreshUrlListener = null;
    this._unsubscribeStore = null;
  }

  disconnectedCallback() {
    if (this._refreshUrlListener) {
      window.removeEventListener("popstate", this._refreshUrlListener);
      window.removeEventListener("hashchange", this._refreshUrlListener);
      window.removeEventListener("urlchange", this._refreshUrlListener);
      this._refreshUrlListener = null;
    }
    this._unsubscribeStore?.();
    this._unsubscribeStore = null;
    this._initialized = false; // permite volver a escuchar si se reconecta
  }

  connectedCallback() {
    if (this._initialized) return;
    this._initialized = true;

    const endpoint = this.getAttribute("endpoint");
    const useUrl = this.hasAttribute("url");
    const attrPath = this.getAttribute("searchAttribute");
    const storeName = this.getAttribute("storedData");
    const delay = parseInt(this.getAttribute("delay") || "0", 10);
    const checkValueRaw = this.getAttribute("checkValue");

    const tagSlot = this.shadowRoot.querySelector('slot[name="tag"]');
    const fallbackSlot = this.shadowRoot.querySelector("slot:not([name])");
    const assigned = tagSlot.assignedElements()?.[0];

    if (!assigned || (!endpoint && !useUrl) || !attrPath) return;

    const spinner = this.shadowRoot.querySelector(".spinner");
    const getFallbackElements = () => fallbackSlot.assignedElements();

    // Inputs, textareas y selects usan .value; el resto usa textContent
    const isFormField =
      assigned instanceof HTMLInputElement ||
      assigned instanceof HTMLTextAreaElement ||
      assigned instanceof HTMLSelectElement;

    const setContent = (text) => {
      if (isFormField) {
        assigned.value = text;
      } else {
        assigned.textContent = text;
      }
    };

    // Si el autor puso [hidden] en el slot="tag", se respeta.
    // Se guarda una sola vez, para no confundirlo al reconectar.
    this._authorHidden ??= assigned.hidden;

    const showFallback = () => {
      assigned.hidden = true;
      getFallbackElements().forEach((el) => (el.hidden = false));
    };
    const hideFallback = () => {
      assigned.hidden = this._authorHidden;
      getFallbackElements().forEach((el) => (el.hidden = true));
    };

    hideFallback();

    const getDeepValue = (obj, path) =>
      path
        .replace(/\[(\w+)\]/g, ".$1")
        .split(".")
        .reduce((acc, key) => acc?.[key], obj);

    const valueMatches = (value) => {
      if (checkValueRaw == null) return value;

      const expected = checkValueRaw.split(",").map((v) => v.trim());

      if (Array.isArray(value)) {
        const found = expected.find((val) => value.includes(val));
        return found ?? null;
      }
      return expected.includes(String(value)) ? value : null;
    };

    const handleResult = (value) => {
      if (value != null && value !== "") {
        hideFallback();
        setContent(value);
      } else {
        setContent("");
        showFallback();
      }
      spinner.hidden = true;
    };

    const onError = () => handleResult(null);

    const onData = (data) => {
      try {
        handleResult(valueMatches(getDeepValue(data, attrPath)));
      } catch {
        onError();
      }
    };

    // MODO ENDPOINT: fetch directo (standalone o fallback)
    const loadFromEndpoint = () => {
      spinner.hidden = false;
      fetch(endpoint)
        .then(async (res) => {
          if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
          const text = await res.text();
          return text.trim() ? JSON.parse(text) : null;
        })
        .then(onData)
        .catch(onError);
    };

    // MODO URL: lee query params
    const loadFromUrlParams = () => {
      const params = new URLSearchParams(window.location.search);
      handleResult(valueMatches(params.get(attrPath)));
    };

    // MODO STORE: reacciona a los eventos del ProxyStore
    const loadFromStore = async () => {
      spinner.hidden = false;
      await customElements.whenDefined("proxy-store");
      if (!this.isConnected) return;

      if (!window.__proxyStores?.[storeName]) {
        console.warn(
          `[async-tag] No hay ProxyStore "${storeName}". Fallback a fetch directo.`,
        );
        loadFromEndpoint();
        return;
      }

      this._unsubscribeStore?.();
      this._unsubscribeStore = customElements
        .get("proxy-store")
        .watch(storeName, endpoint, { onData, onError });
    };

    if (useUrl) {
      this._refreshUrlListener = loadFromUrlParams;
      loadFromUrlParams();
      window.addEventListener("popstate", this._refreshUrlListener);
      window.addEventListener("hashchange", this._refreshUrlListener);
      window.addEventListener("urlchange", this._refreshUrlListener);
      return;
    }

    const execute = storeName ? loadFromStore : loadFromEndpoint;

    if (delay > 0) {
      setTimeout(() => this.isConnected && execute(), delay);
    } else {
      execute();
    }
  }
}

customElements.define("async-tag", AsyncTag);

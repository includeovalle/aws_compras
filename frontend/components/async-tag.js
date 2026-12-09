/*
  Vie 30 may 2025 06:18:02 CST
  Sun Jul 12 09:07:36 CST 2026
  Dom 12 oct 2025 — refactor: suscripción a ProxyStore vía window.__proxyStores

  USO:
  <async-tag endpoint="/api/user" searchAttribute="user" storedData="localStore">
    <strong slot="tag">user name</strong>
  </async-tag>

  Modos:
  - url           → lee de query params
  - storedData    → lee del ProxyStore (y se suscribe)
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
    if (this._unsubscribeStore) {
      this._unsubscribeStore();
      this._unsubscribeStore = null;
    }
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

    const showFallback = () => {
      assigned.hidden = true;
      getFallbackElements().forEach((el) => (el.hidden = false));
    };
    const hideFallback = () => {
      assigned.hidden = false;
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
        assigned.textContent = value;
      } else {
        assigned.textContent = "";
        showFallback();
      }
      spinner.hidden = true;
    };

    const updateDisplay = (data) => {
      try {
        const raw = endpoint ? (data?.[endpoint] ?? data) : data;
        const deepValue = getDeepValue(raw, attrPath);
        const finalValue = valueMatches(deepValue);
        handleResult(finalValue);
      } catch {
        assigned.textContent = "";
        showFallback();
        spinner.hidden = true;
      }
    };

    const runWithSpinner = (fn) => {
      spinner.hidden = false;
      fn();
    };

    // ============================================================
    // MODO ENDPOINT: fetch directo (standalone o fallback)
    // ============================================================
    const loadFromEndpoint = () => {
      fetch(endpoint)
        .then((res) => res.json())
        .then((data) => updateDisplay({ [endpoint]: data }))
        .catch(() => {
          assigned.textContent = "";
          showFallback();
          spinner.hidden = true;
        });
    };

    // ============================================================
    // MODO URL: lee query params
    // ============================================================
    const loadFromUrlParams = () => {
      const params = new URLSearchParams(window.location.search);
      const value = params.get(attrPath);
      const finalValue = valueMatches(value);
      handleResult(finalValue);
    };

    // ============================================================
    // MODO STORE: lee del ProxyStore y se suscribe
    // ============================================================
    const loadFromStore = async () => {
      // 1. Asegurarnos de que el custom element esté definido
      //    (por si async-tag corre antes que proxy-store)
      if (!customElements.get("proxy-store")) {
        await customElements.whenDefined("proxy-store");
      }

      const store = window.__proxyStores?.[storeName];

      // 2. Sin store → fallback a fetch directo (autonomía total)
      if (!store) {
        console.warn(
          `[async-tag] No hay ProxyStore "${storeName}". Fallback a fetch directo.`,
        );
        loadFromEndpoint();
        return;
      }

      // 3. Lectura inmediata si ya está en memoria
      const cached = store[endpoint];
      if (cached != null) {
        updateDisplay({ [endpoint]: cached });
        return;
      }

      // 4. Aún no llega el dato → suscripción
      spinner.hidden = false;

      this._unsubscribeStore = store.subscribe(endpoint, (value) => {
        updateDisplay({ [endpoint]: value });
      });
    };

    const execute = () => {
      if (useUrl) {
        runWithSpinner(loadFromUrlParams);
      } else if (storeName) {
        // No forzamos spinner global aquí: loadFromStore decide
        // si mostrarlo (solo si no hay cache).
        loadFromStore();
      } else {
        runWithSpinner(loadFromEndpoint);
      }
    };

    // ---------- URL mode ----------
    if (useUrl) {
      this._refreshUrlListener = () => runWithSpinner(loadFromUrlParams);
      execute();
      window.addEventListener("popstate", this._refreshUrlListener);
      window.addEventListener("hashchange", this._refreshUrlListener);
      window.addEventListener("urlchange", this._refreshUrlListener);
      return;
    }

    // ---------- Store mode ----------
    if (storeName) {
      if (delay > 0) {
        setTimeout(execute, delay);
      } else {
        execute();
      }
      return;
    }

    // ---------- Endpoint mode ----------
    setTimeout(execute, delay);
  }
}

customElements.define("async-tag", AsyncTag);

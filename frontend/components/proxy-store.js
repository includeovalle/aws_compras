/*
  Lun 26 may 2025 23:10:34 CST
  Vie 06 jun 2025 18:38:26 CST
  Dom 12 oct 2025 — refactor: sin sessionStorage, solo memoria + eventos

  * @params:
  *   endpoints:  Arreglo con los endpoints que va a traer el componente
  *   objectName: Nombre del proxy donde se almacenará la información
  *
  * API pública (todo desde window.__proxyStores[objectName]):
  *   store[endpoint]                  // lectura directa
  *   store.get(endpoint)              // helper explícito
  *   store.subscribe(endpoint, cb)    // devuelve unsubscribe
  */

window.__proxyStores = window.__proxyStores || {};

// Estado interno de cada store (rawData sin pasar por el Proxy).
const rawStores = new Map(); // objectName -> rawData

export default class ProxyStore extends HTMLElement {
  constructor() {
    super();
    this.proxy = null;
    this.isProxyInitialized = false;
    this.objectName = "";
  }

  static get observedAttributes() {
    return ["endpoints", "objectname", "cache"]; // 'cache' legacy no-op
  }

  connectedCallback() {
    this.objectName = this.getAttribute("objectname");

    if (!this.objectName) {
      console.error("[ProxyStore] El atributo 'objectname' es obligatorio.");
      return;
    }

    this.initProxyStore();

    const endpointsAttr = this.getAttribute("endpoints");
    if (endpointsAttr) {
      this.handleEndpointsChange(endpointsAttr);
      this.removeAttribute("endpoints");
    }
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) return;

    if (name === "objectname") {
      this.objectName = newValue;
      this.initProxyStore();
    }

    // 'cache' se acepta por retrocompatibilidad pero ya no hace nada.

    if (name === "endpoints" && this.isProxyInitialized) {
      this.handleEndpointsChange(newValue);
      this.removeAttribute("endpoints");
    }
  }

  initProxyStore() {
    // Si ya existe un proxy para este objectName, lo reutilizamos.
    // (evita duplicar listeners y mantiene la misma referencia en window)
    if (window.__proxyStores[this.objectName]) {
      this.proxy = window.__proxyStores[this.objectName];
      this.isProxyInitialized = true;
      return;
    }

    const rawData = rawStores.get(this.objectName) || {};
    rawStores.set(this.objectName, rawData);

    const self = this;

    // --- Suscripciones en memoria (no en el DOM) ---
    // Map<key, Set<callback>>
    const subscribers = new Map();

    const notify = (key, value) => {
      // 1. Suscriptores locales de este store
      const set = subscribers.get(key);
      if (set) {
        for (const cb of set) {
          try {
            cb(value);
          } catch (e) {
            console.error(e);
          }
        }
      }

      // 2. Evento global (por si alguien más lo escucha)
      window.dispatchEvent(
        new CustomEvent("proxy-store:update", {
          detail: { storeName: self.objectName, key, value },
        }),
      );
    };

    const proxyInstance = new Proxy(rawData, {
      get: (target, prop) => {
        // Propiedades internas / métodos de la API
        if (prop === "__raw") return target;
        if (prop === "__subscribers") return subscribers;

        if (prop === "get") {
          return (key) => (key in target ? target[key] : null);
        }

        if (prop === "subscribe") {
          return (key, callback) => {
            if (typeof callback !== "function") {
              console.error(
                `[ProxyStore] El callback de suscripción para "${key}" debe ser una función.`,
              );
              return () => {};
            }

            if (!subscribers.has(key)) subscribers.set(key, new Set());
            subscribers.get(key).add(callback);

            return () => {
              subscribers.get(key)?.delete(callback);
            };
          };
        }

        // Lectura normal de datos
        return prop in target ? target[prop] : null;
      },

      set: (target, prop, value) => {
        target[prop] = value;
        notify(prop, value);
        return true;
      },
    });

    window.__proxyStores[this.objectName] = proxyInstance;
    this.proxy = proxyInstance;
    this.isProxyInitialized = true;
  }

  /**
   * Helpers de instancia — delegan al proxy.
   * Se mantienen por si alguien accede vía el custom element.
   */
  get(key) {
    return this.proxy?.get?.(key) ?? null;
  }

  subscribe(key, callback) {
    return this.proxy?.subscribe?.(key, callback) ?? (() => {});
  }

  fetchAndStoreEndpoints(endpointArray) {
    if (!Array.isArray(endpointArray) || !this.isProxyInitialized) return;

    endpointArray.forEach((endpoint) => {
      if (!endpoint || typeof endpoint !== "string") return;

      if (this.proxy[endpoint] !== null && this.proxy[endpoint] !== undefined) {
        console.log(
          `[ProxyStore] "${endpoint}" ya está en memoria, se omite fetch.`,
        );
        return;
      }

      fetch(endpoint)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
          return res.json();
        })
        .then((data) => {
          this.proxy[endpoint] = data;
        })
        .catch((err) => {
          console.error(`[ProxyStore] Error en fetch para "${endpoint}":`, err);
        });
    });
  }

  handleEndpointsChange(newValue) {
    if (!newValue) return;
    try {
      const decoded = decodeURIComponent(newValue);
      const endpoints = JSON.parse(decoded);
      this.fetchAndStoreEndpoints(endpoints);
    } catch (err) {
      console.error(
        `[ProxyStore] Formato JSON inválido en endpoints: "${newValue}"`,
        err,
      );
    }
  }
}

customElements.define("proxy-store", ProxyStore);

/*
 * Lun 26 may 2025 23:10:34 CST
 * Vie 06 jun 2025 18:38:26 CST
 * Dom 12 oct 2025 — refactor: sin sessionStorage, solo memoria + eventos
 * Mié 23 dic 2026 — fix: respuestas vacías / null, peticiones duplicadas y errores
 *
 * @params:
 *   endpoints:  Arreglo con los endpoints que va a traer el componente
 *   objectName: Nombre del proxy donde se almacenará la información
 *
 * API pública (todo desde window.__proxyStores[objectName]):
 *   store[endpoint]                  // lectura directa
 *   store.get(endpoint)              // helper explícito
 *   store.subscribe(endpoint, cb)    // devuelve unsubscribe
 *
 *   store.status(endpoint)           // "pending" | "ok" | "empty" | "error"
 *
 * Eventos globales en window:
 *   "proxy-store:update"  detail: { storeName, key, value, status }
 *   "proxy-store:error"   detail: { storeName, key, error }
 */

window.__proxyStores = window.__proxyStores || {};

// Estado interno de cada store (rawData sin pasar por el Proxy).
const rawStores = new Map(); // objectName -> rawData

// Peticiones en curso, para no repetirlas.
const pending = new Set(); // "objectName|endpoint"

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
    }
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) return;

    if (name === "objectname" && newValue) {
      this.objectName = newValue;
      this.initProxyStore();
    }

    // 'cache' se acepta por retrocompatibilidad pero ya no hace nada.

    if (name === "endpoints" && this.isProxyInitialized) {
      this.handleEndpointsChange(newValue);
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

    const storeName = this.objectName;
    const rawData = rawStores.get(storeName) || {};
    rawStores.set(storeName, rawData);

    // --- Suscripciones en memoria (no en el DOM) ---
    // Map<key, Set<callback>>
    const subscribers = new Map();

    const errors = new Map(); // key -> último error

    const status = (key) => {
      if (errors.has(key)) return "error";
      if (!(key in rawData)) return "pending";
      return rawData[key] === null ? "empty" : "ok";
    };

    const fail = (key, error) => {
      errors.set(key, error);
      window.dispatchEvent(
        new CustomEvent("proxy-store:error", {
          detail: { storeName, key, error },
        }),
      );
    };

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
          detail: { storeName, key, value, status: status(key) },
        }),
      );
    };

    const proxyInstance = new Proxy(rawData, {
      get: (target, prop) => {
        // Propiedades internas / métodos de la API
        if (prop === "__raw") return target;
        if (prop === "__subscribers") return subscribers;

        if (prop === "status") return status;
        if (prop === "fail") return fail;
        if (prop === "clearError") return (key) => errors.delete(key);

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
        errors.delete(prop);
        notify(prop, value);
        return true;
      },
    });

    window.__proxyStores[storeName] = proxyInstance;
    this.proxy = proxyInstance;
    this.isProxyInitialized = true;
  }

  /**
   * Escucha los eventos de un endpoint. Si ya había respuesta (o error)
   * antes de llamar, avisa de inmediato. Devuelve la función para dejar de oír.
   */
  static watch(storeName, key, { onData, onError }) {
    const listener = (event) => {
      const detail = event.detail;
      if (detail.storeName !== storeName || detail.key !== key) return;
      if (event.type === "proxy-store:error") onError(detail.error);
      else onData(detail.value);
    };

    window.addEventListener("proxy-store:update", listener);
    window.addEventListener("proxy-store:error", listener);

    const store = window.__proxyStores[storeName];
    const current = store?.status(key);
    if (current === "ok" || current === "empty") onData(store[key]);
    else if (current === "error") onError();

    return () => {
      window.removeEventListener("proxy-store:update", listener);
      window.removeEventListener("proxy-store:error", listener);
    };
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

    const proxy = this.proxy;
    const storeName = this.objectName;

    endpointArray.forEach((endpoint) => {
      if (!endpoint || typeof endpoint !== "string") return;

      // "in" distingue "nunca se cargó" de "se cargó y vino vacío"
      if (endpoint in proxy) {
        console.log(
          `[ProxyStore] "${endpoint}" ya está en memoria, se omite fetch.`,
        );
        return;
      }

      const requestId = `${storeName}|${endpoint}`;
      if (pending.has(requestId)) return;
      pending.add(requestId);
      proxy.clearError(endpoint); // reintento: vuelve a "pending"

      fetch(endpoint)
        .then(async (res) => {
          if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
          const text = await res.text(); // no falla con cuerpo vacío
          return text.trim() ? JSON.parse(text) : null;
        })
        .then((data) => {
          proxy[endpoint] = data; // notifica también cuando es null
        })
        .catch((err) => {
          console.error(`[ProxyStore] Error en fetch para "${endpoint}":`, err);
          proxy.fail(endpoint, err);
        })
        .finally(() => pending.delete(requestId));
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

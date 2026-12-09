// BUTTON overhaul
// Mon Oct 21 11:01:29 AM CST 2024
// Mon Apr 14 08:56:42 PM CST 2025
// Tue Apr 15 07:51:45 PM CST 2025
// MiÃ© 07 may 2025 19:05:57 CST
// Dom 18 may 2025 20:32:35 CST
// MiÃ© 21 may 2025 06:54:48 CST
// Lun 02 jun 2025 18:55:49 CST
// Sun Jul 12 08:52:40 CST 2026
// Fri Sep 18 15:57:35 CST 2026 => add onchangepost
//
// We register into this web-component the endpoints we are going to open on the page
// <post-listener endpoints='["/api/teams/accept", "/api/teams/control", "endpoint3...",]'></post-listener>
// so this webcomponent will search for buttons containing attribute 'endpoint'
// then will attach the post functionalities
//@params:
// success
// error
// ids
// href: string
// delay?: number
// closest?: string
// interactWithParams?: boolean envia la info del url
// onchangepost
// --------USAGE-----------
// <button
// class="cta"
// interactWithParams="true"
// success=" InformaciÃ³n Validada âœ…"
// ids='["password", "username"]'
// endpoint="/login"
// closest="form|tr|section|..."
// href="/registrar-productos/" error="No se pudo iniciar session âŒ">
//   Continuar
// </button>
//
// onchangepost:
//
// <form>
//   <input
//     type="file"
//     name="imagen"
//     endpoint="/api/images/upload"
//     onchangepost
//     event="image-uploaded"
//   >
// </form>
//:

// ============================================================================
// 1. GESTOR INDEXEDDB (Store & Forward con soporte para Blob/File)
// ============================================================================
const OfflineQueueDB = {
  dbName: "PostListenerOfflineDB",
  storeName: "pending_requests",

  async open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(this.dbName, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName, {
            keyPath: "id",
            autoIncrement: true,
          });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async enqueue(endpoint, body, isFormData) {
    const db = await this.open();
    let serializablePayload = body;

    // Conversión de FormData a un Array que IndexedDB puede clonar (soporta Blobs/Files)
    if (isFormData && body instanceof FormData) {
      serializablePayload = [];
      for (const [key, value] of body.entries()) {
        serializablePayload.push({ key, value });
      }
    }

    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, "readwrite");
      const store = tx.objectStore(this.storeName);

      const request = store.add({
        endpoint,
        payload: serializablePayload,
        isFormData,
        createdAt: new Date().toISOString(),
      });

      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(tx.error || e);
    });
  },

  async getAll() {
    const db = await this.open();
    return new Promise((resolve) => {
      const tx = db.transaction(this.storeName, "readonly");
      const req = tx.objectStore(this.storeName).getAll();
      req.onsuccess = () => resolve(req.result);
    });
  },

  async remove(id) {
    const db = await this.open();
    const tx = db.transaction(this.storeName, "readwrite");
    tx.objectStore(this.storeName).delete(id);
  },
};

// ============================================================================
// 2. REENVÍO AUTOMÁTICO AL RECUPERAR CONEXIÓN
// ============================================================================
let isSyncingOfflineQueue = false;

async function processOfflineQueue() {
  if (!navigator.onLine || isSyncingOfflineQueue) return;
  isSyncingOfflineQueue = true;

  try {
    const pendingRequests = await OfflineQueueDB.getAll();

    for (const req of pendingRequests) {
      try {
        let body;
        let headers = {};

        if (req.isFormData) {
          body = new FormData();
          if (Array.isArray(req.payload)) {
            req.payload.forEach(({ key, value }) => body.append(key, value));
          }
        } else {
          headers["Content-Type"] = "application/json";
          body =
            typeof req.payload === "string"
              ? req.payload
              : JSON.stringify(req.payload);
        }

        const response = await fetch(req.endpoint, {
          method: "POST",
          headers,
          body,
        });

        if (response.ok || (response.status >= 400 && response.status < 500)) {
          await OfflineQueueDB.remove(req.id);
        } else {
          break;
        }
      } catch (err) {
        console.warn(
          "[StoreAndForward] Reintento fallido, se conserva en cola:",
          err,
        );
        break;
      }
    }
  } finally {
    isSyncingOfflineQueue = false;
  }
}

window.addEventListener("online", processOfflineQueue);

// ============================================================================
// 3. INTERCEPTOR DE PETICIONES 'post-request'
// ============================================================================
window.addEventListener("post-request", async (e) => {
  const { endpoint, payload, button, onSuccess, onError, resolveRequest } =
    e.detail;

  if (!endpoint || !button) {
    resolveRequest?.();
    return;
  }

  const hasFiles = (obj) => {
    if (!obj || typeof obj !== "object") return false;
    if (obj instanceof FormData) return true;
    return Object.values(obj).some(
      (val) =>
        val instanceof File ||
        val instanceof Blob ||
        (val instanceof FileList && val.length > 0),
    );
  };

  const prepareBodyAndHeaders = (rawPayload) => {
    if (rawPayload instanceof FormData) {
      return { body: rawPayload, isFormData: true, headers: {} };
    }

    if (hasFiles(rawPayload)) {
      const formData = new FormData();
      Object.entries(rawPayload || {}).forEach(([key, value]) => {
        if (value instanceof FileList) {
          Array.from(value).forEach((file) => formData.append(key, file));
        } else if (value instanceof File || value instanceof Blob) {
          formData.append(key, value);
        } else if (value !== null && value !== undefined) {
          formData.append(
            key,
            typeof value === "object" ? JSON.stringify(value) : value,
          );
        }
      });
      return { body: formData, isFormData: true, headers: {} };
    }

    return {
      body: Object.keys(rawPayload || {}).length
        ? JSON.stringify(rawPayload)
        : null,
      isFormData: false,
      headers: { "Content-Type": "application/json" },
    };
  };

  const { body, isFormData, headers } = prepareBodyAndHeaders(payload);

  try {
    if (!navigator.onLine) {
      throw new TypeError("Failed to fetch (Offline Mode)");
    }

    const response = await fetch(endpoint, { method: "POST", headers, body });

    let json = null;
    try {
      json = await response.json();
    } catch {}

    if (!response.ok) {
      onError?.(response, json);
      return;
    }

    const eventName = button.getAttribute("event");
    if (eventName) {
      button.dispatchEvent(
        new CustomEvent(eventName, { detail: json, bubbles: true }),
      );
    }

    onSuccess?.(response, json);
  } catch (err) {
    console.warn(
      "[post-request] Capturada falla de conexión. Guardando en IndexedDB...",
      err,
    );

    try {
      await OfflineQueueDB.enqueue(endpoint, body, isFormData);

      onSuccess?.(
        new Response(null, {
          status: 202,
          statusText: "Accepted (Enqueued Offline)",
        }),
        {
          offlineEnqueued: true,
        },
      );
    } catch (dbError) {
      console.error(
        "[post-request] Error crítico al guardar en IndexedDB:",
        dbError,
      );
      onError?.(null, null, dbError);
    }
  } finally {
    resolveRequest?.();
  }
});

// ============================================================================
// 4. WEB COMPONENT: PostListener
// ============================================================================
export default class PostListener extends HTMLElement {
  constructor() {
    super();
    this.handleButtonClick = this.handleButtonClick.bind(this);
    this.handleChangePost = this.handleChangePost.bind(this);
  }

  get endpoints() {
    try {
      return JSON.parse(this.getAttribute("endpoints") || "[]");
    } catch {
      return [];
    }
  }

  async connectedCallback() {
    try {
      await OfflineQueueDB.open();
    } catch (err) {
      console.error("Error al inicializar IndexedDB:", err);
    }

    this.searchDomAndAttachListeners();

    this.observer = new MutationObserver(() => {
      this.searchDomAndAttachListeners();
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  disconnectedCallback() {
    this.observer?.disconnect();
  }

  buildFilePayload(element, storedAttributes) {
    const scopeElement = this.getScopeElement(element, storedAttributes);
    const formData = new FormData();
    const file = element.files?.[0];

    if (file) {
      formData.append(element.name || "file", file, file.name);
    }

    storedAttributes.ids.forEach((id) => {
      const input = (scopeElement || document).querySelector(`#${id}`);
      if (!input || input.type === "file") return;

      formData.append(
        input.id,
        input.type === "checkbox" ? input.checked : input.value,
      );
    });

    if (storedAttributes.interactWithParams) {
      const urlParams = new URLSearchParams(window.location.search);
      if (!storedAttributes.ids.length) {
        formData.append("url", window.location.search);
      } else {
        for (const [key, value] of urlParams.entries()) {
          formData.append(key, value);
        }
      }
    }

    return { payload: formData, scopeElement };
  }

  async handleChangePost(event) {
    const element = event.currentTarget;
    if (element.requestInProgress) return;

    const endpoint = element.getAttribute("endpoint")?.trim();
    if (!endpoint) return;

    const storedAttributes = this.getStoredAttributes(element);
    const isFileInput =
      element.tagName.toLowerCase() === "input" && element.type === "file";

    if (isFileInput && !element.files?.length) return;

    const { payload, scopeElement } = isFileInput
      ? this.buildFilePayload(element, storedAttributes)
      : this.buildPayload(element, storedAttributes);

    element.requestInProgress = true;
    element.disabled = true;

    const delay = parseInt(element.getAttribute("delay"), 10);
    const useDelay = !isNaN(delay);

    const onSuccess = () => {
      if (storedAttributes.href) {
        const redirect = () => {
          window.location.href = storedAttributes.href;
        };
        useDelay ? setTimeout(redirect, delay) : redirect();
        return;
      }

      if (scopeElement?.tagName.toLowerCase() === "form") {
        scopeElement.reset?.();
      }
    };

    const onError = () => {
      if (!isFileInput && scopeElement?.tagName.toLowerCase() === "form") {
        scopeElement.reset?.();
      }
    };

    await this.dispatchPostRequest(
      element,
      endpoint,
      payload,
      onSuccess,
      onError,
    );

    const restore = () => {
      element.disabled = false;
      element.requestInProgress = false;
    };

    useDelay ? setTimeout(restore, delay) : restore();
  }

  searchDomAndAttachListeners() {
    const validEndpoints = this.endpoints.map((e) => e.trim());
    const elements = document.querySelectorAll("[endpoint]");

    elements.forEach((element) => {
      const endpoint = element.getAttribute("endpoint")?.trim();

      if (!endpoint || !validEndpoints.includes(endpoint)) {
        return;
      }

      const isButton = element.tagName.toLowerCase() === "button";
      const hasChangePost = element.hasAttribute("onchangepost");

      if (isButton) {
        if (element.dataset.postListenerAttached === "true") return;

        const storedAttributes = this.getStoredAttributes(element);
        element.addEventListener("click", () =>
          this.handleButtonClick(element, endpoint, storedAttributes),
        );

        element.dataset.postListenerAttached = "true";
        return;
      }

      if (hasChangePost) {
        if (element.dataset.postListenerChangeAttached === "true") return;

        element.addEventListener("change", this.handleChangePost);
        element.dataset.postListenerChangeAttached = "true";
      }
    });
  }

  getStoredAttributes(element) {
    return {
      successText: element.getAttribute("success") || "Success",
      errorText: element.getAttribute("error") || "Error",
      ids: this.parseJsonAttribute(element, "ids"),
      names: this.parseJsonAttribute(element, "names"),
      href: element.getAttribute("href"),
      closestSelector: element.getAttribute("closest") || null,
      interactWithParams: element.getAttribute("interactWithParams") === "true",
      originalText: element.textContent?.trim() || "",
    };
  }

  parseJsonAttribute(element, attribute) {
    try {
      return JSON.parse(element.getAttribute(attribute) || "[]");
    } catch {
      return [];
    }
  }

  getScopeElement(element, storedAttributes) {
    return storedAttributes.closestSelector
      ? element.closest(storedAttributes.closestSelector)
      : element.closest("form");
  }

  dispatchPostRequest(element, endpoint, payload, onSuccess, onError) {
    return new Promise((resolve) => {
      const event = new CustomEvent("post-request", {
        detail: {
          endpoint,
          payload,
          button: element,
          onSuccess,
          onError,
          resolveRequest: resolve,
        },
        bubbles: true,
      });

      element.dispatchEvent(event);
    });
  }

  // ==========================================================================
  // MÉTODO AGREGADO: Construcción de Payload exclusivo para Inputs tipo File
  // ==========================================================================
  buildFilePayload(element, storedAttributes) {
    const scopeElement = this.getScopeElement(element, storedAttributes);
    const fieldName = element.getAttribute("name") || "file";
    const payload = {};

    if (element.multiple) {
      payload[fieldName] = Array.from(element.files);
    } else {
      payload[fieldName] = element.files[0];
    }

    // Si además tiene el atributo interactWithParams, se añaden los query params
    if (storedAttributes.interactWithParams) {
      const urlParams = new URLSearchParams(window.location.search);
      for (const [key, value] of urlParams.entries()) {
        payload[key] = value;
      }
    }

    return { payload, scopeElement };
  }

  buildPayload(element, storedAttributes) {
    const scopeElement = this.getScopeElement(element, storedAttributes);
    const formData = {};

    storedAttributes.ids.forEach((id) => {
      const input = (scopeElement || document).querySelector(`#${id}`);
      if (!input) return;

      formData[input.id] =
        input.type === "checkbox" ? input.checked : input.value;
    });

    if (storedAttributes.interactWithParams) {
      const urlParams = new URLSearchParams(window.location.search);
      for (const [key, value] of urlParams.entries()) {
        formData[key] = value;
      }
    }

    return { payload: formData, scopeElement };
  }

  async handleButtonClick(button, endpoint, storedAttributes) {
    if (button.requestInProgress) return;

    button.disabled = true;
    button.requestInProgress = true;

    const scopeElement = this.getScopeElement(button, storedAttributes);

    if (
      scopeElement &&
      scopeElement.tagName.toLowerCase() === "form" &&
      !scopeElement.checkValidity()
    ) {
      scopeElement.reportValidity();
      button.disabled = false;
      button.requestInProgress = false;
      return;
    }

    const { payload: formData } = this.buildPayload(button, storedAttributes);
    const delay = parseInt(button.getAttribute("delay"), 10);
    const useDelay = !isNaN(delay);

    const resetOrRedirect = () => {
      if (storedAttributes.href) {
        window.location.href = storedAttributes.href;
      } else if (scopeElement?.tagName.toLowerCase() === "form") {
        scopeElement.reset?.();
      }
    };

    const onSuccess = () => {
      button.textContent = storedAttributes.successText;
      useDelay ? setTimeout(resetOrRedirect, delay) : resetOrRedirect();
    };

    const onError = () => {
      button.textContent = storedAttributes.errorText;
    };

    await this.dispatchPostRequest(
      button,
      endpoint,
      formData,
      onSuccess,
      onError,
    );

    const restore = () => {
      button.textContent = storedAttributes.originalText;
      button.disabled = false;
      button.requestInProgress = false;
    };

    useDelay ? setTimeout(restore, delay) : restore();
  }
}

customElements.define("post-listener", PostListener);

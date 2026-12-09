// Atributo:Tipo,Valor por defecto,Descripción
// api-endpoint,String,"""/api/user/logout""",URL a la cual se enviará la petición HTTP para cerrar sesión.
// redirect-href,String,"""/index.html""",URL de destino a la que se redirigirá al usuario tras un cierre de sesión exitoso.
// method,String,"""POST""","Método HTTP de la petición (POST, GET, etc.). Se convierte automáticamente a mayúsculas."
// credentials,String,"""include""","Política de credenciales para fetch (ej. include, same-origin, omit)."
// clear-session,Boolean,false,"Si está presente, ejecuta un window.sessionStorage.clear() antes de la redirección."
// label,String,"""Cerrar sesión""",Texto que se muestra dentro del botón.

export default class LogoutButton extends HTMLElement {
  static get observedAttributes() {
    return [
      "api-endpoint",
      "href",
      "method",
      "clear-session",
      "label",
      "credentials",
    ];
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._handleClick = this._handleClick.bind(this);
  }

  connectedCallback() {
    this._render();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue !== newValue && this.isConnected) {
      this._render();
    }
  }

  // --- Getters de atributos con defaults ---
  get apiEndpoint() {
    return this.getAttribute("api-endpoint") || "/api/user/logout";
  }
  get redirectHref() {
    return this.getAttribute("href") || "/index.html";
  }
  get method() {
    return (this.getAttribute("method") || "POST").toUpperCase();
  }
  get credentials() {
    return this.getAttribute("credentials") || "include";
  }
  get clearSession() {
    return this.hasAttribute("clear-session");
  }
  get label() {
    return this.getAttribute("label") || "Cerrar sesión";
  }

  _render() {
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: inline-block; }
        button {
          font: inherit;
          padding: 0.5rem 1rem;
          cursor: pointer;
          border: 1px solid #ccc;
          border-radius: 6px;
          background: #fff;
        }
        button:hover { background: #f5f5f5; }
        button:disabled { opacity: 0.6; cursor: not-allowed; }
      </style>
      <button type="button">${this.label}</button>
    `;
    this._button = this.shadowRoot.querySelector("button");
    this._button.addEventListener("click", this._handleClick);
  }

  disconnectedCallback() {
    this._button?.removeEventListener("click", this._handleClick);
  }

  async _handleClick() {
    const btn = this._button;
    if (btn.disabled) return;
    btn.disabled = true;

    try {
      const res = await fetch(this.apiEndpoint, {
        method: this.method,
        credentials: this.credentials,
      });

      if (!res.ok) {
        throw new Error(`Logout failed: ${res.status} ${res.statusText}`);
      }

      if (this.clearSession) {
        window.sessionStorage.clear();
      }

      // Emitimos un evento por si el consumidor quiere interceptar la redirección
      const event = new CustomEvent("logout-success", {
        bubbles: true,
        composed: true,
        detail: { response: res, redirectHref: this.redirectHref },
      });
      const shouldRedirect = this.dispatchEvent(event);

      if (shouldRedirect && this.redirectHref) {
        window.location.replace(this.redirectHref);
      }
    } catch (err) {
      console.error("[logout-button]", err);
      this.dispatchEvent(
        new CustomEvent("logout-error", {
          bubbles: true,
          composed: true,
          detail: { error: err },
        }),
      );
      btn.disabled = false;
    }
  }
}

customElements.define("logout-button", LogoutButton);

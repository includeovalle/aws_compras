export default class LoadingSpinner extends HTMLElement {
  #timer = null;

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  static get observedAttributes() {
    return ["delay"];
  }

  get delay() {
    const val = parseInt(this.getAttribute("delay"), 10);
    return Number.isNaN(val) ? 200 : val;
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (name === "delay" && oldValue !== newValue && this.isConnected) {
      this.startLoading();
    }
  }

  connectedCallback() {
    this.render();
    this.startLoading();
  }

  disconnectedCallback() {
    clearTimeout(this.#timer);
  }

  startLoading() {
    clearTimeout(this.#timer);
    this.removeAttribute("loaded");

    this.#timer = setTimeout(() => {
      this.setAttribute("loaded", "");
      this.dispatchEvent(new CustomEvent("loaded", { bubbles: true }));
    }, this.delay);
  }

  render() {
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
        }

        /* Cuando NO tiene el atributo "loaded", oculta los hijos */
        :host(:not([loaded])) ::slotted(*) {
          display: none !important;
        }

        /* Cuando TIENE el atributo "loaded", oculta el spinner */
        :host([loaded]) .loading-spinner {
          display: none;
        }

        .spinner {
          width: 24px;
          height: 24px;
          border: 3px solid rgba(0, 0, 0, 0.1);
          border-top-color: currentColor;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      </style>

      <div class="loading-spinner" role="status" aria-label="Cargando">
        <div class="spinner"></div>
      </div>
      <slot></slot>
    `;
  }
}

customElements.define("loading-spinner", LoadingSpinner);

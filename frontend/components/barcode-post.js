/*
 *
Jue 03 dic 2026 — feat: web component exclusivo para POST por código de barras con sufijo Tab
 *
 * - @params:
 * -     endpoint: URL del endpoint al que se enviará el POST en JSON.
 * -     emit?: Nombre del CustomEvent a emitir al recibir respuesta OK (por defecto "barcode:success").
 * -     delay?: Retraso en ms antes de restaurar el estado del input o redirigir.
 * -     href?: URL a la que redirigir tras una respuesta exitosa.
 *
 * - @events:
 * -     <emit> | barcode:success: detail = { code, data } cuando response.ok es true.
 * -     barcode:error: detail = { code, status, data | error } en fallo HTTP o de red.
 *
 * USAGE:
 * <barcode-post endpoint="/api/get-item-by-barcode" delay="150" emit="api-return">
 *   <input type="text" name="barcode_scan" autocomplete="off" />
 * </barcode-post>
 *
 * NOTE: Intercepta `Tab` (`event.key === "Tab"`) cuando el input tiene contenido para
 * retener el foco y evitar saltar a otro campo; cuando `emit` está definido, no limpia
 * ni reenfoca el input automáticamente para no pisar flujos externos como `<auto-fill>`.
 */

export default class BarcodePost extends HTMLElement {
  constructor() {
    super();
    this.requestInProgress = false;
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleChange = this.handleChange.bind(this);
  }

  connectedCallback() {
    this.input = this.querySelector("input");
    if (!this.input) return;

    this.input.addEventListener("keydown", this.handleKeyDown);
    this.input.addEventListener("change", this.handleChange);
  }

  disconnectedCallback() {
    if (!this.input) return;

    this.input.removeEventListener("keydown", this.handleKeyDown);
    this.input.removeEventListener("change", this.handleChange);
  }

  async handleKeyDown(event) {
    if (event.key !== "Tab") return;

    const code = this.input.value.trim();
    if (!code) return;

    event.preventDefault();
    await this.submitBarcode(code);
  }

  async handleChange() {
    const code = this.input.value.trim();
    if (!code || this.requestInProgress) return;

    await this.submitBarcode(code);
  }

  async submitBarcode(code) {
    if (this.requestInProgress) return;

    const endpoint = this.getAttribute("endpoint")?.trim();
    if (!endpoint) return;

    const fieldName = this.input.getAttribute("name") || "barcode";
    const emittedEvent = this.getAttribute("emit")?.trim();
    const eventName = emittedEvent || "barcode:success";
    const delay = parseInt(this.getAttribute("delay"), 10);
    const useDelay = !isNaN(delay);
    const redirectHref = this.getAttribute("href")?.trim();

    this.requestInProgress = true;
    this.input.disabled = true;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ [fieldName]: code }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        this.dispatchEvent(
          new CustomEvent("barcode:error", {
            bubbles: true,
            composed: true,
            detail: { code, status: response.status, data },
          }),
        );
        return;
      }

      this.dispatchEvent(
        new CustomEvent(eventName, {
          bubbles: true,
          composed: true,
          detail: { code, data },
        }),
      );

      if (redirectHref) {
        const redirect = () => {
          window.location.href = redirectHref;
        };
        useDelay ? setTimeout(redirect, delay) : redirect();
        return;
      }

      // Solo vacia el input si no se delego el flujo a un evento externo (`emit`)
      if (!emittedEvent) {
        this.input.value = "";
      }
    } catch (error) {
      this.dispatchEvent(
        new CustomEvent("barcode:error", {
          bubbles: true,
          composed: true,
          detail: { code, error },
        }),
      );
    } finally {
      const restore = () => {
        this.input.disabled = false;
        this.requestInProgress = false;
        if (!redirectHref && !emittedEvent) {
          this.input.focus();
        }
      };

      useDelay ? setTimeout(restore, delay) : restore();
    }
  }
}

customElements.define("barcode-post", BarcodePost);

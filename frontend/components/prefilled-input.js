// export default class PrefilledInput extends HTMLElement {
//   constructor() {
//     super();
//
//     this.input = null;
//     this.paramName = null;
//
//     this._initialized = false;
//     this._lastValue = undefined;
//     this._handleUrlChange = null;
//   }
//
//   connectedCallback() {
//     if (this._initialized) {
//       return;
//     }
//
//     /*
//      * Tomamos el input que YA existe.
//      */
//     this.input = this.querySelector('input');
//
//     if (!this.input) {
//       console.warn(
//         '<prefilled-input> requiere un elemento <input> como hijo.'
//       );
//       return;
//     }
//
//     /*
//      * Ejemplo:
//      *
//      * params="temp_1"
//      *
//      * busca:
//      *
//      * ?temp_1=25
//      */
//     this.paramName = this.getAttribute('params');
//
//     if (!this.paramName) {
//       console.warn(
//         '<prefilled-input> requiere el atributo "params".'
//       );
//       return;
//     }
//
//     this._initialized = true;
//
//     /*
//      * Esperamos a que los demás componentes,
//      * incluido input-to-params, terminen de inicializarse.
//      */
//     queueMicrotask(() => {
//       this._updateFromUrl();
//     });
//
//     /*
//      * La URL es nuestro controlador de estado.
//      *
//      * Cada vez que input-to-params cambie la URL,
//      * HistoryLivePatch emitirá "urlchange".
//      */
//     this._handleUrlChange = () => {
//       this._updateFromUrl();
//     };
//
//     window.addEventListener(
//       'urlchange',
//       this._handleUrlChange
//     );
//   }
//
//   _getUrlValue() {
//     const params = new URLSearchParams(
//       window.location.search
//     );
//
//     return params.get(this.paramName);
//   }
//
//   _updateFromUrl() {
//     if (!this.input || !this.paramName) {
//       return;
//     }
//
//     const value = this._getUrlValue();
//
//     /*
//      * Si el valor no cambió, no tocamos el input.
//      */
//     if (value === this._lastValue) {
//       return;
//     }
//
//     /*
//      * Guardamos el estado actual de la URL.
//      */
//     this._lastValue = value;
//
//     /*
//      * Si el parámetro no existe,
//      * dejamos el input vacío.
//      */
//     if (value === null) {
//       this.input.value = '';
//       return;
//     }
//
//     /*
//      * Inyectamos el estado proveniente de la URL.
//      */
//     this.input.value = value;
//   }
//
//   disconnectedCallback() {
//     if (this._handleUrlChange) {
//       window.removeEventListener(
//         'urlchange',
//         this._handleUrlChange
//       );
//     }
//   }
// }
//
// customElements.define(
//   'prefilled-input',
//   PrefilledInput
// );

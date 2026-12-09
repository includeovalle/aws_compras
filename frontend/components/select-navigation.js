// export default class SelectNavigation extends HTMLElement {
//   connectedCallback() {
//     const targetSelector = this.getAttribute('target');
//
//     if (!targetSelector) return;
//
//     const select = document.querySelector(targetSelector);
//
//     if (!select) return;
//
//     select.addEventListener('change', () => {
//       if (!select.value) return;
//
//       window.location.href = select.value;
//     });
//   }
// }
//
// customElements.define('select-navigation', SelectNavigation);

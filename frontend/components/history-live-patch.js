/**
 * Sun Jul 12 09:30:28 CST 2026
 * Tue Sep  1 18:46:05 CST 2026
 *
 * GLOBAL FIX:
 * History-patch para disparar 'urlchange'
 *
 * Incluye:
 * - pushState
 * - replaceState
 * - popstate
 * - useUrlEffect() estilo React useEffect
 * - Dependencias
 * - Cleanup
 * - Evita ejecuciones innecesarias
 *
 * Ejemplo:
 *
 * const cleanup = useUrlEffect(
 *   () => {
 *     console.log('URL cambió');
 *
 *     return () => {
 *       console.log('cleanup');
 *     };
 *   },
 *   () => [
 *     window.location.pathname,
 *     window.location.search,
 *   ]
 * );
 *
 * cleanup();
 */

export default class HistoryLivePatch extends HTMLElement {
  constructor() {
    super();

    this.applyPatch();
    this.installUseUrlEffect();
  }

  connectedCallback() {}

  /**
   * ============================================================
   * HISTORY PATCH
   * ============================================================
   */

  applyPatch() {
    // Evitar múltiples parches
    if (window.history._patched) {
      return;
    }

    const dispatchUrlChange = () => {
      window.dispatchEvent(new Event("urlchange"));
    };

    const patch = (type) => {
      const original = history[type];

      history[type] = function (...args) {
        const result = original.apply(this, args);

        dispatchUrlChange();

        return result;
      };
    };

    patch("pushState");
    patch("replaceState");

    // Back / Forward
    window.addEventListener("popstate", dispatchUrlChange);

    window.history._patched = true;

    console.log(
      "[UrlChangePatch] History parcheado, eventos urlchange activos.",
    );
  }

  /**
   * ============================================================
   * useUrlEffect
   * ============================================================
   *
   * Simula:
   *
   * useEffect(effect, dependencies)
   *
   * pero las dependencias se obtienen mediante una función.
   *
   * Ejemplo:
   *
   * useUrlEffect(
   *   () => {
   *     console.log('Ejecutando effect');
   *
   *     return () => {
   *       console.log('Cleanup');
   *     };
   *   },
   *   () => [
   *     window.location.pathname,
   *     window.location.search,
   *   ]
   * );
   */

  installUseUrlEffect() {
    // Evitar instalarlo múltiples veces
    if (window.useUrlEffect) {
      return;
    }

    window.useUrlEffect = (effect, getDependencies = () => []) => {
      if (typeof effect !== "function") {
        throw new TypeError("useUrlEffect: effect debe ser una función.");
      }

      if (typeof getDependencies !== "function") {
        throw new TypeError(
          "useUrlEffect: getDependencies debe ser una función.",
        );
      }

      let previousDependencies;
      let cleanup;

      /**
       * Compara dependencias como React:
       * Object.is()
       */
      const dependenciesChanged = (previous, current) => {
        // Primera ejecución
        if (!previous) {
          return true;
        }

        // Diferente cantidad de dependencias
        if (previous.length !== current.length) {
          return true;
        }

        return current.some(
          (value, index) => !Object.is(value, previous[index]),
        );
      };

      /**
       * Ejecuta el effect si cambiaron
       * las dependencias.
       */
      const executeEffect = () => {
        const currentDependencies = getDependencies();

        if (!Array.isArray(currentDependencies)) {
          throw new TypeError(
            "useUrlEffect: getDependencies debe retornar un Array.",
          );
        }

        if (!dependenciesChanged(previousDependencies, currentDependencies)) {
          return;
        }

        /**
         * Cleanup del efecto anterior
         */
        if (typeof cleanup === "function") {
          cleanup();
          cleanup = undefined;
        }

        previousDependencies = [...currentDependencies];

        /**
         * Ejecutar nuevo effect
         */
        const result = effect();

        /**
         * Guardar cleanup
         */
        if (typeof result === "function") {
          cleanup = result;
        }
      };

      /**
       * Ejecutar inmediatamente,
       * igual que un useEffect después
       * del primer render.
       */
      executeEffect();

      /**
       * Escuchar cambios de URL.
       */
      window.addEventListener("urlchange", executeEffect);

      /**
       * Función para desmontar el effect.
       */
      return () => {
        window.removeEventListener("urlchange", executeEffect);

        if (typeof cleanup === "function") {
          cleanup();
          cleanup = undefined;
        }
      };
    };

    console.log("[UrlChangePatch] useUrlEffect() disponible globalmente.");
  }
}

customElements.define("history-live-patch", HistoryLivePatch);

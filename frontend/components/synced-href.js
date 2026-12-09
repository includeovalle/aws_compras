/**
 * <synced-href>
 *
 * Sincroniza el href de todos los <a synced> con los
 * query params actuales de la URL.
 *
 * Uso:
 *
 *   <synced-href></synced-href>
 *
 *   <a synced href="./por-grupo/index.html">
 *     <h3 data-map="nombreGrupo" ...></h3>
 *   </a>
 *
 * Atributos por enlace (opcionales):
 *   - synced-keep="id,grupo"    params a conservar (default: todos)
 *   - synced-drop="debug,tmp"   params a eliminar
 *   - synced-merge="current|target"
 *   - synced="false"            desactiva ese enlace
 *
 * El componente observa el DOM, así que los <a synced>
 * añadidos dinámicamente también se sincronizan.
 */

export default class SyncedHref extends HTMLElement {
  constructor() {
    super();
    this._onUrlChange = this._onUrlChange.bind(this);
    this._observer = null;
    this._scheduled = false;
  }

  connectedCallback() {
    this._syncAll();

    window.addEventListener("urlchange", this._onUrlChange);
    window.addEventListener("popstate", this._onUrlChange);

    // Observar cambios en el DOM para enlaces nuevos
    this._observer = new MutationObserver(() => this._schedule());
    this._observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "href",
        "synced",
        "synced-keep",
        "synced-drop",
        "synced-merge",
      ],
    });
  }

  disconnectedCallback() {
    window.removeEventListener("urlchange", this._onUrlChange);
    window.removeEventListener("popstate", this._onUrlChange);
    this._observer?.disconnect();
    this._observer = null;
  }

  _onUrlChange() {
    this._syncAll();
  }

  _schedule() {
    if (this._scheduled) return;
    this._scheduled = true;
    queueMicrotask(() => {
      this._scheduled = false;
      this._syncAll();
    });
  }

  _syncAll() {
    const links = document.querySelectorAll("a[synced]");
    for (const link of links) {
      this._syncOne(link);
    }
  }

  _parseList(value) {
    if (!value) return null;
    return value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }

  _syncOne(anchor) {
    const synced = anchor.getAttribute("synced");
    if (synced === "false") return;

    // Guardar el href "base" la primera vez
    if (!anchor.dataset.syncedBaseHref) {
      const raw = anchor.getAttribute("href") || "";
      const [base, query = ""] = raw.split("?");
      anchor.dataset.syncedBaseHref = base;
      anchor.dataset.syncedBaseQuery = query;
    }

    const base = anchor.dataset.syncedBaseHref;
    const baseQuery = anchor.dataset.syncedBaseQuery || "";

    const keep = this._parseList(anchor.getAttribute("synced-keep"));
    const drop = this._parseList(anchor.getAttribute("synced-drop")) || [];
    const merge = anchor.getAttribute("synced-merge") || "current";

    const currentParams = new URLSearchParams(window.location.search);
    const targetParams = new URLSearchParams(baseQuery);

    const merged = new URLSearchParams();
    const first = merge === "target" ? targetParams : currentParams;
    const second = merge === "target" ? currentParams : targetParams;

    for (const [k, v] of first.entries()) {
      if (keep && !keep.includes(k)) continue;
      if (drop.includes(k)) continue;
      merged.set(k, v);
    }
    for (const [k, v] of second.entries()) {
      if (keep && !keep.includes(k)) continue;
      if (drop.includes(k)) continue;
      merged.set(k, v);
    }

    const qs = merged.toString();
    const newHref = qs ? `${base}?${qs}` : base;

    if (anchor.getAttribute("href") !== newHref) {
      anchor.setAttribute("href", newHref);
    }
  }
}

customElements.define("synced-href", SyncedHref);

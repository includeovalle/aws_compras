/*
 *
 *
 * @params:
 *     endpoint: Endpoint al que haremos el llamado (o clave dentro del store).
 *     searchAttribute: Ruta (dot-path) dentro del JSON que apunta al arreglo
 *                      de elementos a renderizar.
 *     storedData?: Nombre del <proxy-store> registrado en window.__proxyStores.
 *                  Si no se provee (o no existe), el componente hace fetch
 *                  directo (modo standalone).
 *     sortBy?: Ruta (dot-path) por la que ordenar inicialmente los datos.
 *     sortOrder?: "asc" | "desc" (default: "asc"). Solo aplica si sortBy existe.
 *     columnsThatSort?: Lista separada por comas de columnas ordenables
 *                       (reservado para ordenamiento global).
 *     nestedSortableColumns?: Lista separada por comas de columnas ordenables
 *                             dentro de cada tarjeta (ordenamiento local).
 *
 * SLOTS:
 *     slot="target"  → contenedor donde se renderizarán los items.
 *     slot="li"      → plantilla de cada item (se clona por cada elemento).
 *
 * ATRIBUTOS DE PLANTILLA (en el slot="li"):
 *     data-value="ruta"   → asigna el valor a `clone.value` (inputs/selects).
 *     data-text="ruta"    → asigna el valor a `clone.textContent`.
 *     data-map="ruta"     → motor de plantilla recursivo:
 *                            - primitivo → textContent / src / href / value
 *                            - array     → renderiza usando el primer hijo
 *                                          como template (o join con ", ")
 *                            - objeto    → procesa data-map anidados
 *     data-map-fallback   → valor por defecto si el dato es null/undefined/vacío.
 *
 * ATRIBUTOS DE COLUMNA:
 *     data-column="clave"         → marca una celda como perteneciente a una
 *                                   columna; se oculta si ningún alumno tiene
 *                                   valor en esa clave.
 *     data-column-hidden          → fuerza ocultar el elemento.
 *
 * ATRIBUTOS DE ORDENAMIENTO:
 *     data-sort="columna"         → header ordenable (global o local).
 *     data-sort-global            → marca el contenedor de sort global.
 *     data-local-container        → marca el contenedor de filas dentro de una
 *                                   tarjeta (sort local).
 *     data-card                   → identifica la tarjeta (padre del contenedor
 *                                   local) para aislar el sort.
 *
 * USAGE:
 *
 *   <!-- Modo standalone (fetch directo) -->
 *   <interactive-list
 *     endpoint="/api/teams"
 *     searchAttribute="teams"
 *     sortBy="name"
 *     sortOrder="asc"
 *   >
 *     <ul slot="target">
 *       <li slot="li" data-map="name"></li>
 *     </ul>
 *   </interactive-list>
 *
 *   <!-- Modo con ProxyStore -->
 *   <interactive-list
 *     endpoint="/api/user/info"
 *     storedData="localStore"
 *     searchAttribute="teams"
 *   >
 *     <ul slot="target">
 *       <li slot="li">
 *         <span data-map="name"></span>
 *         <img data-map="avatar" />
 *       </li>
 *     </ul>
 *   </interactive-list>
 *
 *   <!-- Con array de objetos y template anidado -->
 *   <interactive-list endpoint="/api/courses" searchAttribute="courses">
 *     <ul slot="target">
 *       <li slot="li">
 *         <h3 data-map="title"></h3>
 *         <ul data-map="students">
 *           <li data-map="name"></li>
 *         </ul>
 *       </li>
 *     </ul>
 *   </interactive-list>
 *
 *   <!-- Con fallback para valores vacíos -->
 *   <interactive-list endpoint="/api/users" searchAttribute="users">
 *     <ul slot="target">
 *       <li slot="li">
 *         <span data-map="nickname" data-map-fallback="Sin apodo"></span>
 *       </li>
 *     </ul>
 *   </interactive-list>
 *
 *   <!-- Sort local por columnas dentro de cada tarjeta -->
 *   <interactive-list
 *     endpoint="/api/groups"
 *     searchAttribute="groups"
 *     nestedSortableColumns="name,age"
 *   >
 *     <div slot="target">
 *       <div slot="li" data-card>
 *         <div data-local-container>
 *           <div data-column="name">...</div>
 *           <div data-column="age">...</div>
 *         </div>
 *         <button data-sort="name">Ordenar por nombre</button>
 *         <button data-sort="age">Ordenar por edad</button>
 *       </div>
 *     </div>
 *   </interactive-list>
 *
 *   <!-- Columnas dinámicas: se ocultan si ningún alumno tiene valor -->
 *   <interactive-list endpoint="/api/classes" searchAttribute="classes">
 *     <ul slot="target">
 *       <li slot="li">
 *         <span data-column="nombre" data-map="nombre"></span>
 *         <span data-column="email" data-map="email"></span>
 *       </li>
 *     </ul>
 *   </interactive-list>
 *
 * NOTE:
 *   - El componente busca `[slot="target"]` y `[slot="li"]` dentro de sí mismo.
 *     Si no existen, loguea error y aborta el render.
 *   - En modo ProxyStore, si el dato ya está en memoria (`store[endpoint]`),
 *     se usa inmediatamente; si no, se suscribe y resuelve al llegar.
 *     La suscripción se cancela tras el primer render inicial.
 *   - `sortContainer` ordena comparando `textContent` de `[data-column]`;
 *     detecta números y usa `localeCompare` con `numeric: true` para strings.
 *   - `applyColumnVisibility` asume que cada item tiene `item.alumnos` (array)
 *     para decidir qué columnas mostrar. Si no existe, todas las columnas
 *     con `data-column` se ocultan.
 *   - `processTemplate` ignora elementos `[data-map]` que tengan un ancestro
 *     también `[data-map]` (evita procesamiento doble en anidamientos).
 */
export default class InteractiveList extends HTMLElement {
  constructor() {
    super();

    this.endpoint = "";
    this.searchAttribute = "";
    this.storedData = "";

    this.sortBy = "";
    this.sortOrder = "asc";

    this.columnsThatSort = [];
    this.nestedSortableColumns = [];

    this._unsubscribeStore = null;
  }

  connectedCallback() {
    this.endpoint = this.getAttribute("endpoint") ?? "";
    this.searchAttribute = this.getAttribute("searchAttribute") ?? "";
    this.storedData = this.getAttribute("storedData") ?? "";

    this.sortBy = this.getAttribute("sortBy") ?? "";
    this.sortOrder = this.getAttribute("sortOrder") ?? "asc";

    this.columnsThatSort = (this.getAttribute("columnsThatSort") || "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);

    this.nestedSortableColumns = (
      this.getAttribute("nestedSortableColumns") || ""
    )
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);

    this.render();
  }

  disconnectedCallback() {
    this._unsubscribeStore?.();
    this._unsubscribeStore = null;
  }

  async render() {
    try {
      const json = await this.getData();

      // Puede llegar null si nos quedamos esperando al store
      if (json == null) return;

      const data = this.getDeepValue(json, this.searchAttribute);

      if (!Array.isArray(data)) {
        console.warn(
          "[interactive-list] searchAttribute no apunta a un arreglo.",
          data,
        );
        return;
      }

      const items = this.sortBy ? this.sortData(data) : [...data];

      const target = this.querySelector('[slot="target"]');

      if (!target) {
        console.error('[interactive-list] No existe slot="target".');
        return;
      }

      const originalTemplate = target.querySelector('[slot="li"]');

      if (!originalTemplate) {
        console.error('[interactive-list] No existe slot="li".');
        return;
      }

      const template = originalTemplate.cloneNode(true);

      // Limpia el target y el template original
      originalTemplate.remove();
      target.querySelectorAll(':scope > :not([slot="li"])').forEach(() => {});
      // Elimina renders previos (por si re-renderizamos al recibir update del store)
      target
        .querySelectorAll(":scope > [data-rendered]")
        .forEach((el) => el.remove());

      for (const item of items) {
        const clone = template.cloneNode(true);

        clone.removeAttribute("slot");
        clone.setAttribute("data-rendered", "");

        const valuePath = clone.getAttribute("data-value");
        const textPath = clone.getAttribute("data-text");

        if (valuePath) {
          const value = this.getDeepValue(item, valuePath);
          clone.value = value ?? "";
          clone.removeAttribute("data-value");
        }

        if (textPath) {
          const text = this.getDeepValue(item, textPath);
          clone.textContent = text ?? "";
          clone.removeAttribute("data-text");
        } else {
          this.processTemplate(clone, item);
        }

        this.applyColumnVisibility(clone, item);
        target.appendChild(clone);
      }

      this.attachSorting();
    } catch (err) {
      console.error("[interactive-list]", err);
    }
  }

  /*
   * ---------------------------------------------------------
   * DATA
   * ---------------------------------------------------------
   */

  async getData() {
    // Modo standalone: sin store
    if (!this.storedData) {
      return this.fetchEndpoint();
    }

    // Esperar a que proxy-store esté definido (por si acaso)
    if (!customElements.get("proxy-store")) {
      await customElements.whenDefined("proxy-store");
    }

    const store = window.__proxyStores?.[this.storedData];

    // Sin store → fallback a fetch
    if (!store) {
      console.warn(
        `[interactive-list] No hay ProxyStore "${this.storedData}". Fallback a fetch.`,
      );
      return this.fetchEndpoint();
    }

    // 1. ¿Ya está el dato en memoria?
    const cached = store[this.endpoint];
    if (cached != null) {
      return cached;
    }

    // 2. Aún no llega → suscribirse y resolver cuando llegue
    return new Promise((resolve) => {
      this._unsubscribeStore?.();

      this._unsubscribeStore = store.subscribe(this.endpoint, (data) => {
        // Cancelamos la suscripción: ya no necesitamos más updates para el render inicial
        this._unsubscribeStore?.();
        this._unsubscribeStore = null;

        resolve(data);
      });
    });
  }

  async fetchEndpoint() {
    console.log("[interactive-list] Fetch:", this.endpoint);

    const response = await fetch(this.endpoint);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return await response.json();
  }

  /*
   * ---------------------------------------------------------
   * TEMPLATE ENGINE
   * ---------------------------------------------------------
   */

  processTemplate(template, data) {
    const mappedElements = Array.from(template.querySelectorAll("[data-map]"));

    for (const element of mappedElements) {
      const parentMapped = element.parentElement?.closest("[data-map]");

      if (parentMapped) {
        continue;
      }

      const path = element.getAttribute("data-map");
      const value = this.getDeepValue(data, path);

      this.setMappedValue(element, value);
    }
  }

  setMappedValue(element, value) {
    if (Array.isArray(value)) {
      this.renderArray(element, value);
      return;
    }

    if (value !== null && typeof value === "object") {
      this.renderObject(element, value);
      return;
    }

    this.setPrimitiveValue(element, value);
    element.setAttribute("data-map", value);
  }

  /*
   * ---------------------------------------------------------
   * ARRAYS
   * ---------------------------------------------------------
   */

  renderArray(element, values) {
    if (values.length === 0) {
      const fallback = element.getAttribute("data-map-fallback");
      element.replaceChildren();
      if (fallback) element.textContent = fallback;
      element.removeAttribute("data-map");
      return;
    }

    const isObjectArray = values.every(
      (value) =>
        value !== null && typeof value === "object" && !Array.isArray(value),
    );

    if (isObjectArray) {
      this.renderObjectArray(element, values);
      return;
    }

    this.renderPrimitiveArray(element, values);
  }

  renderPrimitiveArray(element, values) {
    const template = element.firstElementChild;

    if (!template) {
      element.textContent = values.map((value) => value ?? "").join(", ");
      element.removeAttribute("data-map");
      return;
    }

    const templateClone = template.cloneNode(true);
    element.replaceChildren();

    for (const value of values) {
      const clone = templateClone.cloneNode(true);
      clone.removeAttribute("data-map");
      this.setPrimitiveValue(clone, value);
      element.appendChild(clone);
    }

    element.removeAttribute("data-map");
  }

  renderObjectArray(element, values) {
    const template = element.firstElementChild;

    if (!template) {
      console.warn(
        "[interactive-list] Array de objetos sin template.",
        element,
      );
      return;
    }

    const templateClone = template.cloneNode(true);
    element.replaceChildren();

    for (const item of values) {
      const clone = templateClone.cloneNode(true);
      this.processTemplate(clone, item);
      element.appendChild(clone);
    }

    element.removeAttribute("data-map");
  }

  /*
   * ---------------------------------------------------------
   * OBJECTS
   * ---------------------------------------------------------
   */

  renderObject(element, object) {
    this.processTemplate(element, object);
    element.removeAttribute("data-map");
  }

  /*
   * ---------------------------------------------------------
   * PRIMITIVES
   * ---------------------------------------------------------
   */

  setPrimitiveValue(element, value) {
    const fallback = element.getAttribute("data-map-fallback");
    const isEmpty =
      value === null ||
      value === undefined ||
      (typeof value === "string" && value.trim() === "");
    const finalValue = isEmpty ? (fallback ?? "") : value;

    switch (element.tagName.toUpperCase()) {
      case "ASYNC-IF":
        element.setAttribute("value", finalValue);
        break;
      case "IMG":
        element.src = finalValue;
        break;
      case "A":
        element.href = finalValue;
        break;
      case "INPUT":
      case "TEXTAREA":
      case "SELECT":
        element.value = finalValue;
        break;
      default:
        element.textContent = finalValue;
    }

    element.setAttribute("data-map", finalValue);
  }

  /*
   * ---------------------------------------------------------
   * COLUMN VISIBILITY
   * ---------------------------------------------------------
   */

  applyColumnVisibility(groupElement, item) {
    groupElement.querySelectorAll("[data-column-hidden]").forEach((el) => {
      el.hidden = true;
    });

    const columnEls = groupElement.querySelectorAll("[data-column]");
    if (!columnEls.length) return;

    const columns = new Set();
    columnEls.forEach((el) => columns.add(el.getAttribute("data-column")));

    const alumnos = Array.isArray(item?.alumnos) ? item.alumnos : [];
    const activeColumns = new Set();

    for (const column of columns) {
      const hasValue = alumnos.some((alumno) => {
        const value = alumno?.[column];
        return (
          value !== null &&
          value !== undefined &&
          !(typeof value === "string" && value.trim() === "")
        );
      });
      if (hasValue) activeColumns.add(column);
    }

    columnEls.forEach((el) => {
      const column = el.getAttribute("data-column");
      el.hidden = !activeColumns.has(column);
    });
  }

  /*
   * ---------------------------------------------------------
   * SORT DISPATCHER
   * ---------------------------------------------------------
   */

  attachSorting() {
    const hasGlobal = this.querySelector('[slot="target"] [data-sort-global]');

    const hasLocal = Array.from(
      this.querySelectorAll('[slot="target"] [data-sort]'),
    ).some((el) =>
      el.closest("[data-card]")?.querySelector("[data-local-container]"),
    );

    console.log(
      "[interactive-list] hasGlobal:",
      !!hasGlobal,
      "| hasLocal:",
      !!hasLocal,
    );

    if (hasGlobal) this.attachGlobalSort();
    if (hasLocal) this.attachLocalSort();
  }

  attachGlobalSort() {
    // (sin cambios)
  }

  attachLocalSort() {
    const allowed = this.nestedSortableColumns;
    const containers = this.querySelectorAll(
      '[slot="target"] [data-local-container]',
    );

    containers.forEach((container) => {
      const card = container.closest("[data-card]") || container.closest("li");
      if (!card) return;

      card.querySelectorAll("[data-sort]").forEach((header) => {
        const column = header.getAttribute("data-sort");
        if (allowed.length && !allowed.includes(column)) return;

        header.style.cursor = "pointer";
        if (!header.dataset.sortDirection) header.dataset.sortDirection = "asc";

        header.onclick = () => {
          const dir = header.dataset.sortDirection === "asc" ? "desc" : "asc";
          header.dataset.sortDirection = dir;

          card.querySelectorAll("[data-sort]").forEach((other) => {
            if (other !== header) other.removeAttribute("data-sort-direction");
          });

          header.setAttribute("data-sort-direction", dir);
          this.sortContainer(container, column, dir);
        };
      });
    });
  }

  sortContainer(container, column, direction) {
    const dir = direction === "desc" ? -1 : 1;
    const rows = Array.from(container.children);

    const getValue = (row) => {
      const cell = row.querySelector(`[data-column="${column}"]`);
      return cell ? cell.textContent.trim() : null;
    };

    rows.sort((a, b) => {
      const va = getValue(a);
      const vb = getValue(b);

      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;

      const na = Number(va);
      const nb = Number(vb);

      if (!Number.isNaN(na) && !Number.isNaN(nb)) return (na - nb) * dir;

      return (
        String(va).localeCompare(String(vb), undefined, {
          numeric: true,
          sensitivity: "base",
        }) * dir
      );
    });

    for (const row of rows) container.appendChild(row);
  }

  sortData(data) {
    const direction = this.sortOrder.toLowerCase() === "desc" ? -1 : 1;

    return [...data].sort((a, b) => {
      const valueA = this.getDeepValue(a, this.sortBy);
      const valueB = this.getDeepValue(b, this.sortBy);

      if (valueA == null && valueB == null) return 0;
      if (valueA == null) return 1;
      if (valueB == null) return -1;

      if (typeof valueA === "number" && typeof valueB === "number") {
        return (valueA - valueB) * direction;
      }

      return (
        String(valueA).localeCompare(String(valueB), undefined, {
          numeric: true,
          sensitivity: "base",
        }) * direction
      );
    });
  }

  /*
   * ---------------------------------------------------------
   * UTILITIES
   * ---------------------------------------------------------
   */

  getDeepValue(obj, path) {
    if (!path) return obj;

    return path
      .replace(/\[(\w+)\]/g, ".$1")
      .split(".")
      .reduce((acc, key) => acc?.[key], obj);
  }

  // delay() ya no se usa → eliminado
}

customElements.define("interactive-list", InteractiveList);

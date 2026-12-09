class CustomIDGenerator extends HTMLElement {
  connectedCallback() {
    this.generateIds();
  }

  generateIds() {
    const targets = this.querySelectorAll("[data-target-id-generator]");

    const counters = new Map();

    targets.forEach((element) => {
      const prefix = element.dataset.targetIdGenerator;

      console.log("el PREEEE");
      console.log({ prefix });

      if (!prefix) {
        consol.warn("no prefix in", element);
        return;
      }

      const count = (counters.get(prefix) ?? 0) + 1;

      counters.set(prefix, count);

      element.id = `${prefix}${count}`;
    });
  }
}

customElements.define("custom-id-generator", CustomIDGenerator);

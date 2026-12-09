export class MissingRequiredFields extends Error {
  name: string;

  constructor() {
    super("Faltan valores requeridos: email o numero_lista.");
    this.name = "MISSING_REQUIRED_FIELDS";
  }
}

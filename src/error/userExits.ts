export class UserExistsError extends Error {
  code: string;
  nombre: string;

  constructor(nombre: string) {
    super("duplicate nombre");
    this.name = "UserExistsError";
    this.code = "USER_EXISTS";
    this.nombre = nombre;
  }
}

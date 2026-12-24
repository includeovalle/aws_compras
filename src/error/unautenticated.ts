export class NotAuthenticated extends Error {
  statusCode = 401;
  readonly code = "NOT_AUTHENTICATED";

  constructor(message = "El usuario no esta proporcionando un id Valido") {
    super(message);
    this.name = "NotAuthenticated";
  }
}

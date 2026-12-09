export class ConflictError extends Error {
  statusCode = 409;
  code = "STORE_ALREADY_EXISTS";

  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}

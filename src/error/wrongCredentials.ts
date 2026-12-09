export class WrongCredentialsError extends Error {
  code: string;
  email: string;

  constructor(email: string) {
    super(`User ${email} provided wrong credentials`);
    this.name = "Wrong Credentials";
    this.code = "Wrong email or password";
    this.email = email;
  }
}

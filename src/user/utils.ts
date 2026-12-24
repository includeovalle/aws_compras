import { DBRead, DBWrite } from "#db";
import type { UsuarioRegisterInput } from "./types.ts";
import { users } from "#db/schema";
import {
  UserExistsError,
  NotAuthenticated,
  WrongCredentialsError,
} from "#error";
import { eq } from "drizzle-orm";
import { encryptPassword, verifyPassword, hashPassword } from "#utils";
import { LoggerSingleton } from "#singleton";
import { Validation } from "#utils";

export class UserRepository {
  static async getUserById(
    input: string,
  ): Promise<{ nombre: string; role: string | null; id: string }> {
    const usuario = await DBRead.select()
      .from(users)
      .where(eq(users.id, input))
      .limit(1)
      .then((rows) => rows[0]);

    if (!usuario)
      throw new NotAuthenticated("El usuario no proporciono un id valido");

    return {
      id: input,
      nombre: usuario.nombre,
      role: usuario.role,
    };
  }

  static async login({ nombre, password }: UsuarioRegisterInput): Promise<{
    id: string;
    nombre: string;
    role: string | null;
  }> {
    Validation.nombre(nombre);
    Validation.password(password);

    const usuario = await DBRead.select()
      .from(users)
      .where(eq(users.nombre, nombre))
      .limit(1)
      .then((rows) => rows[0]);

    if (!usuario) throw new Error("El usuario no existe");

    const isValid = await verifyPassword(password, usuario.password);
    if (!isValid) throw new WrongCredentialsError(nombre);

    return {
      id: usuario.id,
      nombre: usuario.nombre,
      role: usuario.role,
    };
  }

  static async create(input: UsuarioRegisterInput): Promise<{
    id: string;
    nombre: string;
    role: string | null;
  }> {
    /* validations*/
    Validation.nombre(input.nombre);
    Validation.password(input.password);

    const exists = await DBRead.select({ nombre: users.nombre })
      .from(users)
      .where(eq(users.nombre, input.nombre))
      .limit(1);

    if (exists.length > 0) {
      throw new UserExistsError(input.nombre);
    }

    const encrypted = await encryptPassword(input.password);

    const values: UsuarioRegisterInput = {
      nombre: input.nombre,
      password: encrypted,
    };

    LoggerSingleton.log({ message: "Starting Register" });

    const [registered] = await DBWrite.insert(users).values(values).returning({
      id: users.id,
      nombre: users.nombre,
      role: users.role,
    });

    if (!registered) {
      throw new Error("No se pudo registrar al docente");
    }

    return registered;
  }
}

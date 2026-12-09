// import { DBRead, DBWrite } from "#db";
// import type { MaestroRegisterInput } from "./types.ts";
// import { users } from "#db/schema";
// import type { MaestroInsert } from "#db/schema";
// import { UserExistsError, WrongCredentialsError } from "#error";
// import { eq } from "drizzle-orm";
// import { encryptPassword, verifyPassword } from "#utils";
// import { LoggerSingleton } from "#singleton";
//
// interface UserCredentials {
//   nombre: string;
//   password: string;
//   role?: string;
// }
//
// export class AuthRepository {
//   static async login({
//     nombre,
//     password,
//   }: UserCredentials): Promise<{ id: string; nombre: string; role: string }> {
//     Validation.nombre(nombre);
//     Validation.password(password);
//
//     const usuario = await DBRead.select()
//       .from(users)
//       .where(eq(users.nombre, nombre))
//       .limit(1)
//       .then((rows) => rows[0]);
//
//     if (!usuario) {
//       LoggerSingleton.logInfo({
//         message: "usuario NO encontrado, buscando en alumnos",
//         variables: { nombre },
//       });
//
//       if (!usuario) throw new WrongCredentialsError(nombre);
//     }
//
//     return {
//       id: usuario.id,
//       nombre: usuario.nombre,
//       role: usuario.role,
//     };
//   }
// }

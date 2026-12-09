import { NotAuthenticated } from "#error";
import { createHash } from "node:crypto";
import { fileURLToPath } from "url";
import crypto from "crypto";
import path from "path";
import { DBRead } from "#db";
import type { RequestWithBody } from "#middleware";
import type { ServerResponse } from "http";
import { users } from "#db/schema";
import { eq, and } from "drizzle-orm";
import type { InferSelectModel } from "drizzle-orm";

type Usuario = InferSelectModel<typeof users>;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Adjust this if your "root" is higher or elsewhere
export const projectRoot = process.env.PROJECT_ROOT
  ? path.resolve(process.env.PROJECT_ROOT)  // Docker: /app
  : path.resolve(__dirname, "../")          // local: sube de dist/ a la raíz

export function getContentType(filePath: string): string {
  const ext = path.extname(filePath);
  switch (ext) {
    case ".js":
      return "text/javascript";
    case ".mjs":
      return "text/javascript";
    case ".css":
      return "text/css";
    case ".html":
      return "text/html";
    case ".json":
      return "application/json";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".svg":
      return "image/svg+xml";
    case ".ico":
      return "image/x-icon";
    default:
      return "application/octet-stream";
  }
}

export const createSalt = (): string => crypto.randomBytes(16).toString("hex");

export const hashPassword = (
  password: string,
  salt: string,
): Promise<string> => {
  return new Promise((resolve, reject) => {
    crypto.pbkdf2(password, salt, 1000, 64, "sha512", (err, derivedKey) => {
      if (err) return reject(err);
      resolve(derivedKey.toString("hex"));
    });
  });
};

export const encryptPassword = async (password: string): Promise<string> => {
  const salt = createSalt();
  const hash = await hashPassword(password, salt);
  return `${salt}:${hash}`;
};

export const verifyPassword = async (
  input: string,
  stored: string,
): Promise<boolean> => {
  const [salt, hash] = stored.split(":");
  const newHash = await hashPassword(input, salt);
  return hash === newHash;
};

type CacheMode = "default" | "no-cache" | "no-store";

export function sendCachedJson(
  req: RequestWithBody,
  res: ServerResponse,
  payload: unknown,
  { maxAge = 60, mode = "default" }: { maxAge?: number; mode?: CacheMode } = {},
) {
  const body = JSON.stringify(payload);
  const etag = Validation.computeETag(payload);

  let cacheControl: string;
  switch (mode) {
    case "no-cache":
      // guarda pero revalida siempre (usa ETag)
      cacheControl = "private, no-cache";
      break;
    case "no-store":
      // ni siquiera guardes
      cacheControl = "no-store";
      break;
    default:
      cacheControl = `private, max-age=${maxAge}, must-revalidate`;
  }

  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": cacheControl,
    Vary: "Cookie",
    ETag: etag,
  };

  // Si es no-store no tiene sentido comparar ETag
  if (mode !== "no-store" && req.headers["if-none-match"] === etag) {
    res.writeHead(304, headers);
    res.end();
    return { cached: true };
  }

  res.writeHead(200, headers);
  res.end(body);
  return { cached: false };
}

export class Validation {
  static computeETag(data) {
    const json = JSON.stringify(data);
    return `"${createHash("sha1").update(json).digest("hex")}"`;
  }

  static sanitizeField(value: string, label: string): void {
    if (typeof value !== "string" || value.trim().length < 1) {
      throw new Error(`El ${label} es obligatorio`);
    }
    this.basicSanitize(value, label);
  }

  static basicSanitize(input: string | number, field: string): void {
    if (typeof input !== "string" && typeof input !== "number") {
      throw new Error(`El ${field} debe ser texto o número`);
    }

    if (typeof input === "number" && !Number.isFinite(input)) {
      throw new Error(`El ${field} debe ser un número válido`);
    }

    const value = String(input);

    // Caracteres de control no permitidos.
    // Se permiten \t, \n y \r.
    if (/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(value)) {
      throw new Error(`Caracteres inválidos detectados en ${field}`);
    }

    // Comentarios SQL.
    if (/--|\/\*|\*\//.test(value)) {
      throw new Error(
        `Carácter inválido o intento de inyección detectado en ${field}`,
      );
    }

    // HTML / XML.
    if (/<[^>]*>/.test(value)) {
      throw new Error(`Contenido HTML no permitido en ${field}`);
    }

    // Límite general de tamaño.
    if (value.length > 50_000) {
      throw new Error(`El ${field} excede la longitud permitida`);
    }
  }

  static boolean(value: unknown): void {
    if (typeof value !== "boolean") {
      throw new Error("El campo debe ser un valor booleano (true o false)");
    }
  }

  static date(value: string, field: string): void {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new Error(`La ${field} debe tener formato YYYY-MM-DD`);
    }

    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));

    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      throw new Error(`La ${field} no es una fecha válida`);
    }
  }

  static datetimeLocal(value: string | undefined, field: string): void {
    if (value === undefined || value === "") {
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
      throw new Error(`La ${field} debe tener formato YYYY-MM-DDTHH:mm`);
    }

    const [datePart, timePart] = value.split("T");

    this.date(datePart, field);
    this.time(timePart, field);
  }

  static email(email: string): void {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new NotAuthenticated();
    }
    this.basicSanitize(email, "Email");
  }

  // static async isAlumn(id: Alumno["id"]) {
  //   this.uuid(id, "alumno_id");
  //   const alumno = await DBRead.select({ id: alumnos.id })
  //     .from(alumnos)
  //     .where(eq(alumnos.id, id))
  //     .limit(1)
  //     .then((rows) => rows[0]);
  //
  //   if (!alumno) throw new NotAuthenticated("El alumno no tiene un id valido");
  // }

  // static async isAnswer(id: Respuesta["id"]) {
  //   this.uuid(id, "respuesta_id");
  //   const respuesta = await DBRead.select({ id: respuestas.id })
  //     .from(respuestas)
  //     .where(eq(respuestas.id, id))
  //     .limit(1)
  //     .then((rows) => rows[0]);
  //   if (!respuesta)
  //     throw new NotAuthenticated("el id de la respuesta no existe.");
  // }

  // static async isExercise(id: Ejercicios["id"]) {
  //   this.uuid(id, "ejercicio_id");
  //   const ejercicio = await DBRead.select({ id: ejercicios.id })
  //     .from(ejercicios)
  //     .where(eq(ejercicios.id, id))
  //     .limit(1)
  //     .then((rows) => rows[0]);
  //
  //   if (!ejercicio) throw new NotAuthenticated("El id del ejercicio no existe");
  // }

  // static async isGroup(id: Grupo["id"]) {
  //   this.uuid(id, "grupo_id");
  //   const grupo = await DBRead.select({ id: grupos.id })
  //     .from(grupos)
  //     .where(eq(grupos.id, id))
  //     .limit(1)
  //     .then((rows) => rows[0]);
  //
  //   if (!grupo) throw new NotAuthenticated("El id del grupo no existe");
  // }

  // static async isGroupOwner(grupoId: Grupo["id"], maestroId: Maestro["id"]) {
  //   this.uuid(grupoId, "grupo_id");
  //   this.uuid(maestroId, "teacher_id");
  //
  //   const grupo = await DBRead.select({
  //     id: grupos.id,
  //   })
  //     .from(grupos)
  //     .where(and(eq(grupos.id, grupoId), eq(grupos.maestro_id, maestroId)))
  //     .limit(1)
  //     .then((rows) => rows[0]);
  //
  //   if (!grupo) {
  //     throw new NotAuthenticated("El grupo no pertenece al maestro");
  //   }
  // }

  // static async isExerciseOwner(
  //   ejercicioId: ejercicio["id"],
  //   maestroId: Maestro["id"],
  // ) {
  //   this.uuid(ejercicioId, "ejercicio_id");
  //   this.uuid(maestroId, "teacher_id");
  //
  //   const ejercicio = await DBRead.select({
  //     id: ejercicios.id,
  //   })
  //     .from(ejercicios)
  //     .where(
  //       and(
  //         eq(ejercicios.id, ejercicioId),
  //         eq(ejercicios.maestroId, maestroId),
  //       ),
  //     )
  //     .limit(1)
  //     .then((rows) => rows[0]);
  //
  //   if (!ejercicio) {
  //     throw new NotAuthenticated("El ejercicio no pertenece al maestro");
  //   }
  // }

  static isNumber(value: string): boolean {
    // sanitize before checking digits
    this.basicSanitize(value, "Número");
    return /^\d+$/.test(value);
  }

  static async isUser(id: Usuario["id"]) {
    try {
      this.uuid(id, "usuario_id");
    } catch {
      throw new NotAuthenticated("el id del usuario no es válido.");
    }
    const usuario = await DBRead.select({ id: users.id })
      .from(users)
      .where(eq(users.id, id))
      .limit(1)
      .then((rows) => rows[0]);

    if (!usuario) throw new NotAuthenticated("el id del usuario no existe.");
  }

  // static async isQuestion(id: Pregunta["id"]) {
  //   this.uuid(id, "pregunta_id");
  //   const pregunta = await DBRead.select({ id: preguntas.id })
  //     .from(preguntas)
  //     .where(eq(preguntas.id, id))
  //     .limit(1)
  //     .then((rows) => rows[0]);
  //   if (!pregunta)
  //     throw new NotAuthenticated("el id de la pregunta no existe.");
  // }

  static nivel(n: number): void {
    if (typeof n !== "number" || n < 0 || n > 5) {
      throw new Error("Nivel fuera de rango");
    }
  }

  static nombre(nombre: string): void {
    if (
      typeof nombre !== "string" ||
      nombre.trim().length < 2 ||
      nombre.trim().length > 30
    ) {
      throw new Error("El nombre es obligatorio");
    }
    this.basicSanitize(nombre, "Nombre");
  }

  static password(password: string, length?: number): void {
    if (
      typeof password !== "string" ||
      password.length < (length ? length : 7)
    ) {
      throw new Error("La contraseña debe tener al menos 7 caracteres");
    }
    this.basicSanitize(password, "Contraseña");
  }

  static pregunta(pregunta: string): void {
    if (typeof pregunta !== "string" || pregunta.trim().length < 1) {
      throw new Error(
        "La pregunta es obligatoria y debe tener al menos 3 caracteres",
      );
    }
    this.basicSanitize(pregunta, "Pregunta");
  }

  static respuesta(respuesta: string): void {
    if (typeof respuesta !== "string" || respuesta.trim().length < 1) {
      throw new Error("La respuesta es obligatoria");
    }
    this.basicSanitize(respuesta, "Respuesta");
  }

  static telefono(telefono: string): void {
    this.basicSanitize(telefono, "Teléfono");
    if (!/^\d{7,15}$/.test(telefono)) {
      throw new Error(`Número telefónico inválido ${telefono}`);
    }
  }

  static terminos(accepted: boolean): void {
    if (!accepted) throw new Error("Debes aceptar los términos y condiciones");
  }

  static time(value: string, field: string): void {
    if (typeof value !== "string" || !/^\d{2}:\d{2}$/.test(value)) {
      throw new Error(`La ${field} debe tener formato HH:mm`);
    }

    const [hours, minutes] = value.split(":").map(Number);

    if (hours > 23 || minutes > 59) {
      throw new Error(`La ${field} no es una hora válida`);
    }
  }

  static uuid(value: string, field: string): void {
    if (
      typeof value !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        value,
      )
    ) {
      throw new Error(`El ${field} uuid no es válido`);
    }
  }

  static sanitizeObject(
    obj: Record<string, unknown>,
    uuidFields: string[] = [],
  ): void {
    for (const [key, value] of Object.entries(obj)) {
      if (typeof value === "string") {
        this.basicSanitize(value, key);

        if (uuidFields.includes(key)) {
          this.uuid(value, key);
        }
      }
    }
  }

  static idValidator(id: string): void {
    if (!id) {
      throw new Error(`El id no es válido`);
    }
  }
}

export function normalize(name: string) {
  return name.trim().toLowerCase();
}

//Esta funcion se utiliza para parsear info cuando se pasan los params de la URL
type BodyValue = string;

export async function structureBodyUrl<T extends Record<string, any>>(
  body: T | null | undefined,
): Promise<Record<string, string>> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {} as Record<keyof T, string>;
  }

  const parsed: Record<string, BodyValue> = {};

  const sanitizeEntry = (key: string, value: BodyValue): void => {
    const cleanKey = key.trim();
    const cleanValue = typeof value === "string" ? value.trim() : value;

    if (!cleanKey || cleanValue === "") return;

    Validation.basicSanitize(cleanValue, cleanKey);
    parsed[cleanKey] = cleanValue;
  };

  // Caso 1: llega como { url: "?a=1&b=2" }
  if (typeof body.url === "string") {
    const rawString = body.url.startsWith("?") ? body.url.slice(1) : body.url;
    const params = new URLSearchParams(rawString);

    for (const [key, value] of params.entries()) {
      const cleanKey = key.trim();
      const cleanValue = value.trim();

      // Primera aparición y descarte de vacíos
      if (cleanKey && !(cleanKey in parsed) && cleanValue !== "") {
        sanitizeEntry(cleanKey, cleanValue);
      }
    }
  }
  // Caso 2: llega directamente parseado
  else {
    for (const [key, value] of Object.entries(body)) {
      if (typeof value === "string") {
        sanitizeEntry(key, value);
      }
    }
  }

  return parsed;
}

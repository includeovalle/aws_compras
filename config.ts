export const {
  PORT = "3005",
  SALT = "10",
  JWT_KEY = "un_string_que_debe_ser_largo_y_secure",
  JWT_REFRESH_KEY = "otroosecurestring",
  PASSWORD_WRITE,
  PASSWORD_READ,
  DB_WRITE_USER,
  DB_READ_USER,
  DB_HOST = "localhost",
  DATABASE,
  DB_PORT = "5432",
} = process.env;

export const DATABASE_WRITE_URL =
  process.env.DATABASE_WRITE_URL ||
  `postgres://${DB_WRITE_USER}:${encodeURIComponent(PASSWORD_WRITE!)}@${DB_HOST}:${DB_PORT}/${DATABASE}`;

export const DATABASE_READ_URL =
  process.env.DATABASE_WRITE_URL ||
  `postgres://${DB_READ_USER}:${encodeURIComponent(PASSWORD_READ!)}@${DB_HOST}:${DB_PORT}/${DATABASE}`;

export const port = Number(PORT);
export const salt = Number(SALT);
export const jwtKey = JWT_KEY;

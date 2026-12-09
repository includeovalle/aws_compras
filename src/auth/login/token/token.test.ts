import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { JWT_KEY, JWT_REFRESH_KEY } from "#config";
// AJUSTA el path
import TokenService from "./index.ts";

const payload = { id: "abc-123", role: "user" };

describe("TokenService", () => {
  describe("sign / verify", () => {
    it("roundtrip: verify devuelve el payload original", () => {
      const t = TokenService.sign(payload);
      const d = TokenService.verify<typeof payload>(t);
      assert.equal(d.id, payload.id);
      assert.equal(d.role, payload.role);
    });

    it("expira en 300s", () => {
      const d = jwt.decode(TokenService.sign(payload)) as jwt.JwtPayload;
      assert.equal(d.exp! - d.iat!, 300);
    });

    it("rechaza token firmado con otra llave", () => {
      const forged = jwt.sign(payload, "otra-llave");
      assert.throws(() => TokenService.verify(forged), /invalid signature/);
    });

    it("rechaza token expirado", () => {
      const expired = jwt.sign(payload, JWT_KEY, { expiresIn: -10 });
      assert.throws(() => TokenService.verify(expired), /jwt expired/);
    });

    it("rechaza token con alg none", () => {
      const header = Buffer.from(
        JSON.stringify({ alg: "none", typ: "JWT" }),
      ).toString("base64url");
      const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
      assert.throws(() => TokenService.verify(`${header}.${body}.`));
    });

    it("rechaza basura y string vacío", () => {
      assert.throws(() => TokenService.verify("no-es-jwt"));
      assert.throws(() => TokenService.verify(""));
    });

    it("el access token no verifica como refresh", () => {
      assert.throws(() =>
        TokenService.verifyRefresh(TokenService.sign(payload)),
      );
    });
  });

  describe("signRefresh / verifyRefresh", () => {
    it("roundtrip", () => {
      const d = TokenService.verifyRefresh<typeof payload>(
        TokenService.signRefresh(payload),
      );
      assert.equal(d.id, payload.id);
    });

    it("expira en 7 días", () => {
      const d = jwt.decode(TokenService.signRefresh(payload)) as jwt.JwtPayload;
      assert.equal(d.exp! - d.iat!, 604800);
    });

    it("el refresh no verifica como access", () => {
      assert.throws(() =>
        TokenService.verify(TokenService.signRefresh(payload)),
      );
    });
  });

  describe("refresh()", () => {
    it("genera un access token nuevo sin iat/exp heredados", () => {
      const refresh = TokenService.signRefresh(payload);
      const newAccess = TokenService.refresh(refresh);
      assert.ok(newAccess);
      const d = TokenService.verify<typeof payload>(newAccess!);
      assert.equal(d.id, payload.id);
      assert.equal(d.role, payload.role);
    });

    it("devuelve null con basura", () => {
      assert.equal(TokenService.refresh("basura"), null);
      assert.equal(TokenService.refresh(""), null);
    });

    // ⚠️ BUG REAL: refresh() usa jwt.decode (NO verifica firma).
    // Cualquiera puede fabricar un token y recibir un access token válido.
    // Debe usar this.verifyRefresh(). Quita `todo` cuando lo arregles.
    it("NO debe emitir access token a partir de un refresh forjado", () => {
      const forged = jwt.sign({ id: "x", role: "admin" }, "llave-del-atacante");
      assert.equal(TokenService.refresh(forged), null);
    });

    it("NO debe emitir access token a partir de un refresh expirado", () => {
      const expired = jwt.sign(payload, JWT_REFRESH_KEY, { expiresIn: -10 });
      assert.equal(TokenService.refresh(expired), null);
    });
  });

  describe("getAuthCookies", () => {
    const original = process.env.NODE_ENV;
    afterEach(() => {
      process.env.NODE_ENV = original;
    });

    it("devuelve  con atributos correctos", () => {
      process.env.NODE_ENV = "development";
      const [a, r] = TokenService.getAuthCookies("AAA", "RRR");
      assert.equal(
        a,
        "access_token=AAA; HttpOnly; Path=/; SameSite=Strict; Max-Age=300",
      );
      assert.equal(
        r,
        "refresh_token=RRR; HttpOnly; Path=/; SameSite=Strict; Max-Age=604800",
      );
    });

    it("agrega Secure solo en production", () => {
      process.env.NODE_ENV = "production";
      assert.ok(
        TokenService.getAuthCookies("A", "R").every((c) =>
          c.endsWith("; Secure"),
        ),
      );
      process.env.NODE_ENV = "test";
      assert.ok(
        TokenService.getAuthCookies("A", "R").every(
          (c) => !c.includes("Secure"),
        ),
      );
    });
  });
});

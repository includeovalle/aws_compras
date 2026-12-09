import { describe, it, before, after } from "node:test";
import assert from "node:assert";
import { makeMockRequest, makeMockResponse, newUser, cleanupUser } from "#lib";
import { LoggerSingleton } from "#singleton";
import { UserEngine } from "#src";

describe("User Engine: Logout", async () => {
  // Cleanup before and after to ensure a fresh state (solo lo usa el test del flujo completo)
  before(async () => await cleanupUser(newUser.nombre));
  after(async () => await cleanupUser(newUser.nombre));

  /* ------------------------------------------------------------------ */
  describe("Happy path", async () => {
    it("should log out with 200 and a JSON message", async () => {
      LoggerSingleton.logInfo({ message: "STARTING TEST" });
      // Step 1: Logout
      const req = makeMockRequest({});
      const res = makeMockResponse();
      await UserEngine.logout(req, res);

      // Step 2: Assertions
      assert.strictEqual(
        res.statusCode,
        200,
        `status=${res.statusCode} ${res.body}`,
      );
      assert.strictEqual(res.headers!["Content-Type"], "application/json");
      assert.deepStrictEqual(JSON.parse(res.body!), {
        message: "Properly logged out",
      });

      LoggerSingleton.logInfo({ message: "Logout simulado completado" });
    });

    it("should expire access_token and refresh_token with an empty value and Max-Age=0", async () => {
      // Sin header host el handler no detecta localhost, así que agrega Secure
      const req = makeMockRequest({});
      const res = makeMockResponse();
      await UserEngine.logout(req, res);

      assert.strictEqual(res.statusCode, 200, `body=${res.body}`);
      assert.deepStrictEqual(res.headers!["Set-Cookie"], [
        "access_token=; HttpOnly; Path=/; Max-Age=0; SameSite=Strict; Secure",
        "refresh_token=; HttpOnly; Path=/; Max-Age=0; SameSite=Strict; Secure",
      ]);
    });

    it("should send Clear-Site-Data and anti-cache headers so the logout response is never cached", async () => {
      const req = makeMockRequest({});
      const res = makeMockResponse();
      await UserEngine.logout(req, res);

      assert.strictEqual(res.statusCode, 200, `body=${res.body}`);
      assert.strictEqual(
        res.headers!["Clear-Site-Data"],
        '"cache", "cookies", "storage"',
      );
      assert.strictEqual(
        res.headers!["Cache-Control"],
        "no-store, no-cache, must-revalidate, private",
      );
      assert.strictEqual(res.headers!.Pragma, "no-cache");
      assert.strictEqual(res.headers!.Expires, "0");
    });
  });

  /* ------------------------------------------------------------------ */
  describe("Flag Secure según el host", async () => {
    it("should add Secure to the cookies unless the host is really localhost", async () => {
      // Step 1: localhost with port
      const reqLocal = makeMockRequest({});
      reqLocal.headers.host = "localhost:3000";
      const resLocal = makeMockResponse();
      await UserEngine.logout(reqLocal, resLocal);

      // Step 2: a real domain
      const reqDomain = makeMockRequest({});
      reqDomain.headers.host = "miapp.com";
      const resDomain = makeMockResponse();
      await UserEngine.logout(reqDomain, resDomain);

      // Step 3: a host that only STARTS with "localhost" (el handler usa startsWith)
      const reqSpoof = makeMockRequest({});
      reqSpoof.headers.host = "localhost.evil.com";
      const resSpoof = makeMockResponse();
      await UserEngine.logout(reqSpoof, resSpoof);

      // Step 4: Assertions
      const cookiesLocal = resLocal.headers!["Set-Cookie"] as string[];
      const cookiesDomain = resDomain.headers!["Set-Cookie"] as string[];
      const cookiesSpoof = resSpoof.headers!["Set-Cookie"] as string[];
      assert.ok(
        cookiesLocal.every((c) => !c.includes("Secure")),
        `localhost debe ir sin Secure: ${cookiesLocal}`,
      );
      assert.ok(
        cookiesDomain.every((c) => c.endsWith("; Secure")),
        `un dominio real debe ir con Secure: ${cookiesDomain}`,
      );
      assert.ok(
        cookiesSpoof.every((c) => c.endsWith("; Secure")),
        `"localhost.evil.com" no es localhost y debe ir con Secure: ${cookiesSpoof}`,
      );
    });
  });

  /* ------------------------------------------------------------------ */
  describe("Método HTTP", async () => {
    it("should reject methods other than POST with 405 and never clear the cookies", async () => {
      // Step 1: GET (por ejemplo, un <img> o un link que intente cerrar la sesión)
      const reqGet = makeMockRequest({});
      reqGet.method = "GET";
      const resGet = makeMockResponse();
      await UserEngine.logout(reqGet, resGet);

      // Step 2: PUT
      const reqPut = makeMockRequest({});
      reqPut.method = "PUT";
      const resPut = makeMockResponse();
      await UserEngine.logout(reqPut, resPut);

      // Step 3: DELETE
      const reqDelete = makeMockRequest({});
      reqDelete.method = "DELETE";
      const resDelete = makeMockResponse();
      await UserEngine.logout(reqDelete, resDelete);

      // Step 4: Assertions
      assert.strictEqual(resGet.statusCode, 405, `body=${resGet.body}`);
      assert.strictEqual(resGet.body, "Method Not Allowed");
      assert.strictEqual(resGet.headers?.["Set-Cookie"], undefined);

      assert.strictEqual(resPut.statusCode, 405, `body=${resPut.body}`);
      assert.strictEqual(resPut.body, "Method Not Allowed");
      assert.strictEqual(resPut.headers?.["Set-Cookie"], undefined);

      assert.strictEqual(resDelete.statusCode, 405, `body=${resDelete.body}`);
      assert.strictEqual(resDelete.body, "Method Not Allowed");
      assert.strictEqual(resDelete.headers?.["Set-Cookie"], undefined);
    });
  });

  /* ------------------------------------------------------------------ */
  describe("Sin estado de sesión", async () => {
    it("should answer the same with or without cookies, body or session", async () => {
      // Step 1: Plain request
      const resBase = makeMockResponse();
      await UserEngine.logout(makeMockRequest({}), resBase);

      // Step 2: With (invalid) auth cookies in the request
      const reqCookies = makeMockRequest({});
      reqCookies.headers.cookie = "access_token=abc; refresh_token=xyz";
      const resCookies = makeMockResponse();
      await UserEngine.logout(reqCookies, resCookies);

      // Step 3: With a null body
      const reqNull = makeMockRequest({});
      reqNull.body = null as never;
      const resNull = makeMockResponse();
      await UserEngine.logout(reqNull, resNull);

      // Step 4: With a session
      const reqSession = makeMockRequest({});
      reqSession.session = { user: { id: "any-id" } };
      const resSession = makeMockResponse();
      await UserEngine.logout(reqSession, resSession);

      // Step 5: Logging out again (idempotente)
      const resAgain = makeMockResponse();
      await UserEngine.logout(makeMockRequest({}), resAgain);

      // Step 6: Assertions
      assert.strictEqual(resBase.statusCode, 200, `body=${resBase.body}`);
      assert.strictEqual(resCookies.statusCode, 200, `body=${resCookies.body}`);
      assert.strictEqual(resNull.statusCode, 200, `body=${resNull.body}`);
      assert.strictEqual(resSession.statusCode, 200, `body=${resSession.body}`);
      assert.strictEqual(resAgain.statusCode, 200, `body=${resAgain.body}`);

      assert.strictEqual(resCookies.body, resBase.body);
      assert.strictEqual(resNull.body, resBase.body);
      assert.strictEqual(resSession.body, resBase.body);
      assert.strictEqual(resAgain.body, resBase.body);

      assert.deepStrictEqual(
        resCookies.headers!["Set-Cookie"],
        resBase.headers!["Set-Cookie"],
      );
      assert.deepStrictEqual(
        resSession.headers!["Set-Cookie"],
        resBase.headers!["Set-Cookie"],
      );
    });
  });

  /* ------------------------------------------------------------------ */
  describe("Flujo completo", async () => {
    it("should clear the same cookies login sets and allow logging in again", async () => {
      // Step 1: Register
      const resRegister = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({
          username1: newUser.nombre,
          password1: newUser.password,
        }),
        resRegister,
      );
      assert.strictEqual(
        resRegister.statusCode,
        201,
        `status=${resRegister.statusCode} ${resRegister.body}`,
      );

      // Step 2: Login
      const resLogin = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre,
          password: newUser.password,
        }),
        resLogin,
      );

      // Step 3: Logout
      const resLogout = makeMockResponse();
      await UserEngine.logout(makeMockRequest({}), resLogout);

      // Step 4: Login again after logging out
      const resLoginAgain = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre,
          password: newUser.password,
        }),
        resLoginAgain,
      );
      await cleanupUser(newUser.nombre);

      // Step 5: Assertions
      assert.strictEqual(resLogin.statusCode, 301, `body=${resLogin.body}`);
      assert.strictEqual(resLogout.statusCode, 200, `body=${resLogout.body}`);
      assert.strictEqual(
        resLoginAgain.statusCode,
        301,
        `body=${resLoginAgain.body}`,
      );

      // Para borrar una cookie hay que usar el mismo nombre y el mismo Path con que se creó
      const setByLogin = resLogin.headers!["Set-Cookie"] as string[];
      const clearedByLogout = resLogout.headers!["Set-Cookie"] as string[];
      assert.ok(setByLogin[0]!.startsWith("access_token="));
      assert.ok(setByLogin[1]!.startsWith("refresh_token="));
      assert.ok(clearedByLogout[0]!.startsWith("access_token=;"));
      assert.ok(clearedByLogout[1]!.startsWith("refresh_token=;"));
      assert.ok(setByLogin[0]!.includes("Path=/"));
      assert.ok(setByLogin[1]!.includes("Path=/"));
      assert.ok(clearedByLogout[0]!.includes("Path=/"));
      assert.ok(clearedByLogout[1]!.includes("Path=/"));
    });
  });
});

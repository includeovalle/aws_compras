import { describe, it, before, after } from "node:test";
import assert from "node:assert";
import { makeMockRequest, makeMockResponse, newUser, cleanupUser } from "#lib";
import { LoggerSingleton } from "#singleton";
import { UserEngine } from "#src";

describe("User Engine: Get User Info", async () => {
  let registered: { id: string; nombre: string; role: string };

  // Cleanup before and after to ensure a fresh state
  before(async () => {
    await cleanupUser(newUser.nombre);
    await cleanupUser("ab");

    // Setup: el usuario cuya sesión se usa en los tests
    const res = makeMockResponse();
    await UserEngine.register(
      makeMockRequest({
        username1: newUser.nombre,
        password1: newUser.password,
      }),
      res,
    );
    assert.strictEqual(
      res.statusCode,
      201,
      `Setup failed: ${res.statusCode} ${res.body}`,
    );
    registered = JSON.parse(res.body!).user;
  });
  after(async () => {
    await cleanupUser(newUser.nombre);
    await cleanupUser("ab");
  });

  /* ------------------------------------------------------------------ */
  describe("Happy path", async () => {
    it("should return the public info of the user in session with 200", async () => {
      LoggerSingleton.logInfo({ message: "STARTING TEST" });
      // Step 1: Request with the session of the registered user
      const req = makeMockRequest({});
      req.method = "GET";
      req.session = { user: registered };
      const res = makeMockResponse();
      await UserEngine.getUserInfo(req, res);
      assert.strictEqual(
        res.statusCode,
        200,
        `status=${res.statusCode} ${res.body}`,
      );

      // Step 2: The info comes from the database
      const info = JSON.parse(res.body!);
      assert.strictEqual(info.nombre, registered.nombre);
      assert.strictEqual(info.role, registered.role);

      LoggerSingleton.logInfo({ message: "Info de usuario obtenida" });
    });

    it("should return the id as the user's uuid string", async () => {
      // getUserById se llama con { id } y retorna `id: input`, o sea el objeto { id }
      const req = makeMockRequest({});
      req.method = "GET";
      req.session = { user: registered };
      const res = makeMockResponse();
      await UserEngine.getUserInfo(req, res);
      assert.strictEqual(res.statusCode, 200, `body=${res.body}`);

      const info = JSON.parse(res.body!);
      assert.strictEqual(
        info.id,
        registered.id,
        `id devuelto=${JSON.stringify(info.id)}`,
      );
    });

    it("should expose only id, nombre and role (never the password)", async () => {
      const req = makeMockRequest({});
      req.method = "GET";
      req.session = { user: registered };
      const res = makeMockResponse();
      await UserEngine.getUserInfo(req, res);
      assert.strictEqual(res.statusCode, 200, `body=${res.body}`);

      const info = JSON.parse(res.body!);
      assert.deepStrictEqual(Object.keys(info).sort(), [
        "id",
        "nombre",
        "role",
      ]);
      assert.ok(!res.body!.includes(newUser.password));
    });

    it("should take nombre and role from the database, not from the session", async () => {
      // Step 1: Session with fabricated nombre and role
      const req = makeMockRequest({});
      req.method = "GET";
      req.session = {
        user: { id: registered.id, role: "admin", nombre: "hacker" },
      };
      const res = makeMockResponse();
      await UserEngine.getUserInfo(req, res);

      // Step 2: Assertions
      assert.strictEqual(res.statusCode, 200, `body=${res.body}`);
      const info = JSON.parse(res.body!);
      assert.strictEqual(info.nombre, registered.nombre);
      assert.strictEqual(info.role, registered.role);
    });

    it("should only return the info of the session's user, never of another one", async () => {
      // Step 1: Register a second user
      const resRegister = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: "ab", password1: "otherPass456" }),
        resRegister,
      );
      assert.strictEqual(
        resRegister.statusCode,
        201,
        `status=${resRegister.statusCode} ${resRegister.body}`,
      );
      const second = JSON.parse(resRegister.body!).user;

      // Step 2: Session of Carlos, but the body asks for the id of "ab"
      const reqCarlos = makeMockRequest({ id: second.id, username: "ab" });
      reqCarlos.method = "GET";
      reqCarlos.session = { user: registered };
      const resCarlos = makeMockResponse();
      await UserEngine.getUserInfo(reqCarlos, resCarlos);

      // Step 3: Session of "ab" sees its own info
      const reqAb = makeMockRequest({});
      reqAb.method = "GET";
      reqAb.session = { user: second };
      const resAb = makeMockResponse();
      await UserEngine.getUserInfo(reqAb, resAb);
      await cleanupUser("ab");

      // Step 4: Assertions
      assert.strictEqual(resCarlos.statusCode, 200, `body=${resCarlos.body}`);
      assert.strictEqual(JSON.parse(resCarlos.body!).nombre, registered.nombre);
      assert.strictEqual(resAb.statusCode, 200, `body=${resAb.body}`);
      assert.strictEqual(JSON.parse(resAb.body!).nombre, "ab");
    });
  });

  /* ------------------------------------------------------------------ */
  describe("Sin sesión válida", async () => {
    it("should reject a request without a usable session with 401 and a redirect", async () => {
      // Step 1: No session at all
      const res1 = makeMockResponse();
      await UserEngine.getUserInfo(makeMockRequest({}), res1);

      // Step 2: Empty session
      const req2 = makeMockRequest({});
      req2.session = { user: { id: "" } };
      const res2 = makeMockResponse();
      await UserEngine.getUserInfo(req2, res2);

      // Step 3: Session with a null user
      const req3 = makeMockRequest({});
      req3.session = { user: null };
      const res3 = makeMockResponse();
      await UserEngine.getUserInfo(req3, res3);

      // Step 4: Session with a user without id
      const req4 = makeMockRequest({});
      req4.session = { user: { id: "" } };
      const res4 = makeMockResponse();
      await UserEngine.getUserInfo(req4, res4);

      // Step 5: Assertions
      assert.strictEqual(res1.statusCode, 401, `body=${res1.body}`);
      assert.strictEqual(res2.statusCode, 401, `body=${res2.body}`);
      assert.strictEqual(res3.statusCode, 401, `body=${res3.body}`);
      assert.strictEqual(res4.statusCode, 401, `body=${res4.body}`);
      assert.strictEqual(res1.headers!["Content-Type"], "application/json");

      const body1 = JSON.parse(res1.body!);
      assert.strictEqual(body1.message, "Algo salió mal");
      assert.strictEqual(body1.redirect, "/index.html");
      assert.ok(!("nombre" in body1));
      assert.ok(!("role" in body1));
      assert.strictEqual(JSON.parse(res4.body!).message, "Algo salió mal");
    });

    it("should reject ids that are not valid uuid strings with 401", async () => {
      // Step 1: Number
      const req1 = makeMockRequest({});
      req1.session = { user: { id: "12345" } };
      const res1 = makeMockResponse();
      await UserEngine.getUserInfo(req1, res1);

      // Step 2: Array that contains a valid id
      const req2 = makeMockRequest({});
      req2.session = { user: { id: "registered.id" } };
      const res2 = makeMockResponse();
      await UserEngine.getUserInfo(req2, res2);

      // Step 3: Object (intento tipo NoSQL injection)
      const req3 = makeMockRequest({});
      req3.session = { user: { id: "$ne " } };
      const res3 = makeMockResponse();
      await UserEngine.getUserInfo(req3, res3);

      // Step 4: Plain text
      const req4 = makeMockRequest({});
      req4.session = { user: { id: "not-a-uuid" } };
      const res4 = makeMockResponse();
      await UserEngine.getUserInfo(req4, res4);

      // Step 5: Empty string
      const req5 = makeMockRequest({});
      req5.session = { user: { id: "" } };
      const res5 = makeMockResponse();
      await UserEngine.getUserInfo(req5, res5);

      // Step 6: Assertions
      assert.strictEqual(res1.statusCode, 401, `body=${res1.body}`);
      assert.strictEqual(res2.statusCode, 401, `body=${res2.body}`);
      assert.strictEqual(res3.statusCode, 401, `body=${res3.body}`);
      assert.strictEqual(res4.statusCode, 401, `body=${res4.body}`);
      assert.strictEqual(res5.statusCode, 401, `body=${res5.body}`);
    });

    it("should reject an id that does not exist or that belongs to a deleted user", async () => {
      // Step 1: Well-formed uuid that nobody owns
      const req1 = makeMockRequest({});
      req1.session = { user: { id: "00000000-0000-0000-0000-000000000000" } };
      const res1 = makeMockResponse();
      await UserEngine.getUserInfo(req1, res1);

      // Step 2: Register a user and read its info while it exists
      const resRegister = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: "ab", password1: newUser.password }),
        resRegister,
      );
      assert.strictEqual(
        resRegister.statusCode,
        201,
        `status=${resRegister.statusCode} ${resRegister.body}`,
      );
      const second = JSON.parse(resRegister.body!).user;
      const reqBefore = makeMockRequest({});
      reqBefore.method = "GET";
      reqBefore.session = { user: second };
      const resBefore = makeMockResponse();
      await UserEngine.getUserInfo(reqBefore, resBefore);

      // Step 3: Delete the user and read again with the same session
      await cleanupUser("ab");
      const reqAfter = makeMockRequest({});
      reqAfter.method = "GET";
      reqAfter.session = { user: second };
      const resAfter = makeMockResponse();
      await UserEngine.getUserInfo(reqAfter, resAfter);

      // Step 4: Assertions
      assert.strictEqual(res1.statusCode, 401, `body=${res1.body}`);
      assert.strictEqual(resBefore.statusCode, 200, `body=${resBefore.body}`);
      assert.strictEqual(resAfter.statusCode, 401, `body=${resAfter.body}`);
    });

    it("should not leak stack traces, SQL or database error codes in the 401 body", async () => {
      // Step 1: Id that the database cannot parse
      const res1 = makeMockResponse();
      const req1 = makeMockRequest({});
      req1.session = { user: { id: "not-a-uuid" } };
      await UserEngine.getUserInfo(req1, res1);

      // Step 2: Well-formed id that does not exist
      const res2 = makeMockResponse();
      const req2 = makeMockRequest({});
      req2.session = { user: { id: "00000000-0000-0000-0000-000000000000" } };
      await UserEngine.getUserInfo(req2, res2);

      // Step 3: Assertions
      assert.strictEqual(res1.statusCode, 401, `body=${res1.body}`);
      assert.strictEqual(res2.statusCode, 401, `body=${res2.body}`);
      assert.ok(!/at\s+\S+\s+\(/.test(res1.body!), "looks like a stack trace");
      assert.ok(
        !/select|insert|drizzle|postgres|invalid input/i.test(res1.body!),
      );
      // Un SQLSTATE de Postgres tiene 5 caracteres (por ejemplo 22P02)
      assert.ok(
        !/^[0-9A-Z]{5}$/.test(String(JSON.parse(res1.body!).code)),
        `code=${JSON.parse(res1.body!).code}`,
      );
      assert.ok(
        !/^[0-9A-Z]{5}$/.test(String(JSON.parse(res2.body!).code)),
        `code=${JSON.parse(res2.body!).code}`,
      );
    });
  });
});

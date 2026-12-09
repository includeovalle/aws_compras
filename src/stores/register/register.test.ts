import { describe, it, before, after, afterEach } from "node:test";
import assert from "node:assert";
import { makeMockRequest, makeMockResponse, newUser, cleanupUser } from "#lib";
import { LoggerSingleton } from "#singleton";
import { UserEngine, StoresEngine } from "#src";
import { StoresRepository } from "../utils.ts";
import { normalize } from "#utils";

const STORE_NAME = "Tienda de Prueba";

describe("Stores Engine: Register", async () => {
  let registered: { id: string; nombre: string; role: string };

  // Cleanup before and after to ensure a fresh state
  before(async () => {
    await cleanupUser(newUser.nombre);
    await cleanupUser("ab");

    // Setup: el usuario dueño de las tiendas de prueba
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

  // Cada test que crea la tienda de prueba la borra al terminar
  afterEach(async () => {
    const normalizedStore = normalize(STORE_NAME);
    await StoresRepository.delete({
      nombre: normalizedStore,
      id: registered.id,
    });
  });

  after(async () => {
    await cleanupUser(newUser.nombre);
    await cleanupUser("ab");
  });

  /* ------------------------------------------------------------------ */
  describe("Happy path", async () => {
    it("should register a store for the session user and return only its id", async () => {
      LoggerSingleton.logInfo({ message: "STARTING TEST" });
      // Step 1: Register
      const req = makeMockRequest({
        storename: STORE_NAME,
        comments: "Tienda de pruebas",
      });
      req.session = { user: registered };
      const res = makeMockResponse();
      await StoresEngine.register(req, res);
      assert.ok(
        [200, 201].includes(res.statusCode),
        `Store registration failed: ${res.statusCode} ${res.body}`,
      );

      // Step 2: Response shape
      const store = JSON.parse(res.body!);
      assert.strictEqual(typeof store.id, "string");
      assert.deepStrictEqual(Object.keys(store), ["id"]);

      LoggerSingleton.logInfo({ message: "Registro de tienda completado" });
    });

    it("should assign the store to the session user, ignoring an id sent in the body", async () => {
      // Step 1: Register a second user
      const resUser = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: "ab", password1: newUser.password }),
        resUser,
      );
      assert.strictEqual(
        resUser.statusCode,
        201,
        `status=${resUser.statusCode} ${resUser.body}`,
      );
      const second = JSON.parse(resUser.body!).user;

      // Step 2: Carlos registers the store, but the body carries the id of "ab"
      const req1 = makeMockRequest({
        storename: STORE_NAME,
        comments: "Tienda de pruebas",
        id: second.id,
      });
      req1.session = { user: registered };
      const res1 = makeMockResponse();
      await StoresEngine.register(req1, res1);
      assert.ok(
        [200, 201].includes(res1.statusCode),
        `status=${res1.statusCode} ${res1.body}`,
      );

      // Step 3: "ab" tries to delete it (delete filtra por nombre Y por dueño)
      await StoresRepository.delete({ nombre: STORE_NAME, id: second.id });

      // Step 4: The store still exists, so registering the same name is a conflict
      const req2 = makeMockRequest({
        storename: STORE_NAME,
        comments: "Tienda de pruebas",
      });
      req2.session = { user: registered };
      const res2 = makeMockResponse();
      await StoresEngine.register(req2, res2);

      // Step 5: The real owner deletes it, so the name is free again
      await StoresRepository.delete({ nombre: STORE_NAME, id: registered.id });
      const req3 = makeMockRequest({
        storename: STORE_NAME,
        comments: "Tienda de pruebas",
      });
      req3.session = { user: registered };
      const res3 = makeMockResponse();
      await StoresEngine.register(req3, res3);
      await cleanupUser("ab");

      // Step 6: Assertions
      assert.ok(
        res2.statusCode >= 400 && res2.statusCode < 500,
        `El dueño no es Carlos: status=${res2.statusCode} ${res2.body}`,
      );
      assert.ok(
        [200, 201].includes(res3.statusCode),
        `El dueño no pudo borrarla: status=${res3.statusCode} ${res3.body}`,
      );
    });
  });

  /* ------------------------------------------------------------------ */
  describe("Duplicate constraints", async () => {
    it("should reject registering the same storename twice", async () => {
      // Step 1: Register first store (Success)
      const req1 = makeMockRequest({
        storename: STORE_NAME,
        comments: "Tienda de pruebas",
      });
      req1.session = { user: registered };
      const res1 = makeMockResponse();
      await StoresEngine.register(req1, res1);
      assert.ok(
        [200, 201].includes(res1.statusCode),
        "First store should be created",
      );

      // Step 2: Register the same storename again
      LoggerSingleton.logInfo({
        message: "Attempting to register duplicate storename...",
      });
      const req2 = makeMockRequest({
        storename: STORE_NAME,
        comments: "Otra descripción",
      });
      req2.session = { user: registered };
      const res2 = makeMockResponse();
      await StoresEngine.register(req2, res2);

      // Step 3: Assertions — expect failure (4xx), definitely NOT 200/201
      assert.notStrictEqual(res2.statusCode, 200, "Should NOT return 200");
      assert.notStrictEqual(res2.statusCode, 201, "Should NOT return 201");
      assert.ok(res2.statusCode >= 400 && res2.statusCode < 500);
      const body = JSON.parse(res2.body!);
      assert.match(body.error, /already exists/);
      assert.strictEqual(typeof body.code, "string");
      assert.ok(!("id" in body));
      LoggerSingleton.logInfo({
        message: `Conflict caught correctly: ${body.error}`,
      });
    });

    it("should reject the same storename registered by another user (los nombres son globales)", async () => {
      // Step 1: Register a second user
      const resUser = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: "ab", password1: newUser.password }),
        resUser,
      );
      assert.strictEqual(
        resUser.statusCode,
        201,
        `status=${resUser.statusCode} ${resUser.body}`,
      );
      const second = JSON.parse(resUser.body!).user;

      // Step 2: Carlos registers the store
      const req1 = makeMockRequest({
        storename: STORE_NAME,
        comments: "Tienda de pruebas",
      });
      req1.session = { user: registered };
      const res1 = makeMockResponse();
      await StoresEngine.register(req1, res1);

      // Step 3: "ab" tries the same storename
      const req2 = makeMockRequest({
        storename: STORE_NAME,
        comments: "Tienda de pruebas",
      });
      req2.session = { user: second };
      const res2 = makeMockResponse();
      await StoresEngine.register(req2, res2);
      await cleanupUser("ab");

      // Step 4: Assertions
      assert.ok(
        [200, 201].includes(res1.statusCode),
        `status=${res1.statusCode} ${res1.body}`,
      );
      assert.ok(
        res2.statusCode >= 400 && res2.statusCode < 500,
        `status=${res2.statusCode} ${res2.body}`,
      );
      assert.ok(!("id" in JSON.parse(res2.body!)));
    });

    it("should allow only ONE winner on concurrent registers with the same storename", async () => {
      // Falla si falta UNIQUE en stores.nombre (el SELECT + INSERT no es atómico)
      // Step 1: Fire 5 concurrent registers
      const res0 = makeMockResponse();
      const res1 = makeMockResponse();
      const res2 = makeMockResponse();
      const res3 = makeMockResponse();
      const res4 = makeMockResponse();
      const req0 = makeMockRequest({ storename: STORE_NAME, comments: "c0" });
      const req1 = makeMockRequest({ storename: STORE_NAME, comments: "c1" });
      const req2 = makeMockRequest({ storename: STORE_NAME, comments: "c2" });
      const req3 = makeMockRequest({ storename: STORE_NAME, comments: "c3" });
      const req4 = makeMockRequest({ storename: STORE_NAME, comments: "c4" });
      req0.session = { user: registered };
      req1.session = { user: registered };
      req2.session = { user: registered };
      req3.session = { user: registered };
      req4.session = { user: registered };
      await Promise.all([
        StoresEngine.register(req0, res0),
        StoresEngine.register(req1, res1),
        StoresEngine.register(req2, res2),
        StoresEngine.register(req3, res3),
        StoresEngine.register(req4, res4),
      ]);

      // Step 2: Exactly one 2xx
      const winners = [res0, res1, res2, res3, res4].filter((r) =>
        [200, 201].includes(r.statusCode),
      );
      assert.strictEqual(winners.length, 1, `winners=${winners.length}`);
    });
  });

  /* ------------------------------------------------------------------ */
  describe("Validación de entrada", async () => {
    it("should reject a missing or blank storename without leaking DB errors", async () => {
      // Step 1: Missing storename
      const req1 = makeMockRequest({ comments: "Tienda de pruebas" });
      req1.session = { user: registered };
      const res1 = makeMockResponse();
      await StoresEngine.register(req1, res1);

      // Step 2: Empty storename
      const req2 = makeMockRequest({ storename: "", comments: "c" });
      req2.session = { user: registered };
      const res2 = makeMockResponse();
      await StoresEngine.register(req2, res2);

      // Step 3: Only spaces (structureBodyUrl lo recorta y descarta el campo)
      const req3 = makeMockRequest({ storename: "   ", comments: "c" });
      req3.session = { user: registered };
      const res3 = makeMockResponse();
      await StoresEngine.register(req3, res3);

      // Step 4: Array (structureBodyUrl descarta todo lo que no sea string o number)
      const req4 = makeMockRequest({ storename: [STORE_NAME], comments: "c" });
      req4.session = { user: registered };
      const res4 = makeMockResponse();
      await StoresEngine.register(req4, res4);

      // Step 5: Assertions
      assert.ok(
        res1.statusCode >= 400 && res1.statusCode < 500,
        `body=${res1.body}`,
      );
      assert.ok(
        res2.statusCode >= 400 && res2.statusCode < 500,
        `body=${res2.body}`,
      );
      assert.ok(
        res3.statusCode >= 400 && res3.statusCode < 500,
        `body=${res3.body}`,
      );
      assert.ok(
        res4.statusCode >= 400 && res4.statusCode < 500,
        `body=${res4.body}`,
      );
      assert.strictEqual(typeof JSON.parse(res1.body!).error, "string");
      assert.ok(!("id" in JSON.parse(res1.body!)));

      const allBodies = [res1.body, res2.body, res3.body, res4.body].join(" ");
      assert.ok(
        !/violates|null value|column|postgres|drizzle|insert|cannot read|undefined/i.test(
          allBodies,
        ),
        allBodies,
      );
    });

    it("should reject unsafe storename: control chars, SQL comments, HTML and over 50.000 chars", async () => {
      // Step 1: Control character
      const req1 = makeMockRequest({ storename: "a\u0000b", comments: "c" });
      req1.session = { user: registered };
      const res1 = makeMockResponse();
      await StoresEngine.register(req1, res1);

      // Step 2: SQL comment
      const req2 = makeMockRequest({ storename: "Tienda--X", comments: "c" });
      req2.session = { user: registered };
      const res2 = makeMockResponse();
      await StoresEngine.register(req2, res2);

      // Step 3: HTML
      const req3 = makeMockRequest({
        storename: "<b>Tienda</b>",
        comments: "c",
      });
      req3.session = { user: registered };
      const res3 = makeMockResponse();
      await StoresEngine.register(req3, res3);

      // Step 4: Length
      const req4 = makeMockRequest({
        storename: "x".repeat(50_001),
        comments: "c",
      });
      req4.session = { user: registered };
      const res4 = makeMockResponse();
      await StoresEngine.register(req4, res4);

      // Step 5: Assertions (basicSanitize usa la LLAVE del campo en el mensaje)
      assert.strictEqual(res1.statusCode, 400, `body=${res1.body}`);
      assert.strictEqual(
        JSON.parse(res1.body!).error,
        "Caracteres inválidos detectados en storename",
      );
      assert.strictEqual(res2.statusCode, 400, `body=${res2.body}`);
      assert.strictEqual(
        JSON.parse(res2.body!).error,
        "Carácter inválido o intento de inyección detectado en storename",
      );
      assert.strictEqual(res3.statusCode, 400, `body=${res3.body}`);
      assert.strictEqual(
        JSON.parse(res3.body!).error,
        "Contenido HTML no permitido en storename",
      );
      assert.strictEqual(res4.statusCode, 400, `body=${res4.body}`);
      assert.strictEqual(
        JSON.parse(res4.body!).error,
        "El storename excede la longitud permitida",
      );
    });

    it("should sanitize comments and extra fields too", async () => {
      // Step 1: HTML in comments
      const req1 = makeMockRequest({
        storename: STORE_NAME,
        comments: "<b>hola</b>",
      });
      req1.session = { user: registered };
      const res1 = makeMockResponse();
      await StoresEngine.register(req1, res1);

      // Step 2: Legitimate text with "--" (se rechaza igual que un intento de inyección)
      const req2 = makeMockRequest({
        storename: STORE_NAME,
        comments: "centro -- sucursal 2",
      });
      req2.session = { user: registered };
      const res2 = makeMockResponse();
      await StoresEngine.register(req2, res2);

      // Step 3: HTML in an extra field the handler ignores
      const req3 = makeMockRequest({
        storename: STORE_NAME,
        comments: "c",
        x: "a<b>c",
      });
      req3.session = { user: registered };
      const res3 = makeMockResponse();
      await StoresEngine.register(req3, res3);

      // Step 4: Assertions
      assert.strictEqual(res1.statusCode, 400, `body=${res1.body}`);
      assert.strictEqual(
        JSON.parse(res1.body!).error,
        "Contenido HTML no permitido en comments",
      );
      assert.strictEqual(res2.statusCode, 400, `body=${res2.body}`);
      assert.strictEqual(
        JSON.parse(res2.body!).error,
        "Carácter inválido o intento de inyección detectado en comments",
      );
      assert.strictEqual(res3.statusCode, 400, `body=${res3.body}`);
      assert.strictEqual(
        JSON.parse(res3.body!).error,
        "Contenido HTML no permitido en x",
      );
    });

    it("should not leak DB errors when the storename exceeds the column size", async () => {
      // Pasa sanitize (que solo corta en 50.000), así que puede llegar al INSERT
      const longName = "x".repeat(50_000);
      const req = makeMockRequest({ storename: longName, comments: "c" });
      req.session = { user: registered };
      const res = makeMockResponse();
      await StoresEngine.register(req, res);
      if (res.statusCode < 300)
        await StoresRepository.delete({ nombre: longName, id: registered.id });

      assert.ok(
        !/varchar|value too long|insert|postgres|drizzle|failed query/i.test(
          res.body!,
        ),
        res.body,
      );
    });

    it("should reject bodies that are not objects", async () => {
      // structureBodyUrl devuelve {} para un body inválido: falla como storename faltante
      // Step 1: null
      const req1 = makeMockRequest({});
      req1.body = null as never;
      req1.session = { user: registered };
      const res1 = makeMockResponse();
      await StoresEngine.register(req1, res1);

      // Step 2: array
      const req2 = makeMockRequest({});
      req2.body = [] as never;
      req2.session = { user: registered };
      const res2 = makeMockResponse();
      await StoresEngine.register(req2, res2);

      // Step 3: string
      const req3 = makeMockRequest({});
      req3.body = "hola" as never;
      req3.session = { user: registered };
      const res3 = makeMockResponse();
      await StoresEngine.register(req3, res3);

      // Step 4: Assertions
      assert.ok(
        res1.statusCode >= 400 && res1.statusCode < 500,
        `body=${res1.body}`,
      );
      assert.ok(
        res2.statusCode >= 400 && res2.statusCode < 500,
        `body=${res2.body}`,
      );
      assert.ok(
        res3.statusCode >= 400 && res3.statusCode < 500,
        `body=${res3.body}`,
      );
      assert.ok(!("id" in JSON.parse(res1.body!)));
    });
  });

  /* ------------------------------------------------------------------ */
  describe("Autenticación", async () => {
    it("should answer 401 without a usable session and not leak JS internals", async () => {
      // Step 1: No session at all
      const res1 = makeMockResponse();
      await StoresEngine.register(
        makeMockRequest({ storename: STORE_NAME, comments: "c" }),
        res1,
      );

      // Step 2: Empty session
      const req2 = makeMockRequest({ storename: STORE_NAME, comments: "c" });
      req2.session = { user: { id: "" } };
      const res2 = makeMockResponse();
      await StoresEngine.register(req2, res2);

      // Step 3: Session with a null user
      const req3 = makeMockRequest({ storename: STORE_NAME, comments: "c" });
      req3.session = { user: null };
      const res3 = makeMockResponse();
      await StoresEngine.register(req3, res3);

      // Step 4: Assertions
      assert.strictEqual(res1.statusCode, 401, `body=${res1.body}`);
      assert.strictEqual(res2.statusCode, 401, `body=${res2.body}`);
      assert.strictEqual(res3.statusCode, 401, `body=${res3.body}`);

      const allBodies = [res1.body, res2.body, res3.body].join(" ");
      assert.ok(
        !/destructure|cannot read|undefined|typeerror/i.test(allBodies),
        allBodies,
      );
    });

    it("should reject a session whose user does not exist or was deleted", async () => {
      // Step 1: Well-formed uuid that nobody owns
      const zero = "00000000-0000-0000-0000-000000000000";
      const req1 = makeMockRequest({ storename: STORE_NAME, comments: "c" });
      req1.session = { user: { id: zero } };
      const res1 = makeMockResponse();
      await StoresEngine.register(req1, res1);
      if (res1.statusCode < 300)
        await StoresRepository.delete({ nombre: STORE_NAME, id: zero });

      // Step 2: Register a user, delete it, and keep using its session
      const resUser = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: "ab", password1: newUser.password }),
        resUser,
      );
      assert.strictEqual(
        resUser.statusCode,
        201,
        `status=${resUser.statusCode} ${resUser.body}`,
      );
      const second = JSON.parse(resUser.body!).user;
      await cleanupUser("ab");
      const req2 = makeMockRequest({ storename: STORE_NAME, comments: "c" });
      req2.session = { user: second };
      const res2 = makeMockResponse();
      await StoresEngine.register(req2, res2);
      if (res2.statusCode < 300)
        await StoresRepository.delete({ nombre: STORE_NAME, id: second.id });

      // Step 3: Assertions
      assert.ok(
        res1.statusCode >= 400 && res1.statusCode < 500,
        `body=${res1.body}`,
      );
      assert.ok(
        res2.statusCode >= 400 && res2.statusCode < 500,
        `body=${res2.body}`,
      );
      const allBodies = [res1.body, res2.body].join(" ");
      assert.ok(
        !/foreign key|violates|constraint|insert|postgres|drizzle/i.test(
          allBodies,
        ),
        allBodies,
      );
    });
  });
});

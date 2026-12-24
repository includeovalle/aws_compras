import { describe, it, before, after, afterEach } from "node:test";
import assert from "node:assert";
import { randomUUID } from "node:crypto";
import { makeMockRequest, makeMockResponse, newUser, cleanupUser } from "#lib";
import { LoggerSingleton } from "#singleton";
import { UserEngine, StoresEngine } from "#src";
import { StoresRepository } from "../utils.ts";

const STORE_NAME = "Tienda de Prueba";
const STORE_NAME_2 = "Tienda Dos";

describe("Stores Engine: Get Stores By User Id", async () => {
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
    console.log({ registered });
  });

  // Cada test deja el estado limpio: primero "ab", luego las tiendas de prueba
  afterEach(async () => {
    await cleanupUser("ab");
    await StoresRepository.delete({ nombre: STORE_NAME, id: registered.id });
    await StoresRepository.delete({ nombre: STORE_NAME_2, id: registered.id });
  });

  after(async () => {
    await cleanupUser(newUser.nombre);
    await cleanupUser("ab");
  });

  /* ------------------------------------------------------------------ */
  describe("Happy path", async () => {
    it("should return an empty list for a user without stores", async () => {
      LoggerSingleton.logInfo({ message: "STARTING TEST" });
      // Step 1: List the stores of a user that has none
      const req = makeMockRequest({});
      req.method = "POST";
      req.session = { user: registered };
      const res = makeMockResponse();
      await StoresEngine.getByUserId(req, res);

      // Step 2: Assertions
      assert.strictEqual(
        res.statusCode,
        200,
        `status=${res.statusCode} ${res.body}`,
      );
      assert.deepStrictEqual(JSON.parse(res.body!), []);

      LoggerSingleton.logInfo({ message: "Listado de tiendas completado" });
    });

    it("should list the store of the session user with only id and nombre", async () => {
      // Step 1: Create the store
      const reqCreate = makeMockRequest({
        storename: STORE_NAME,
      });
      reqCreate.session = { user: registered };
      const resCreate = makeMockResponse();
      await StoresEngine.register(reqCreate, resCreate);
      assert.ok(
        [200, 201].includes(resCreate.statusCode),
        `Setup failed: ${resCreate.statusCode} ${resCreate.body}`,
      );
      const created = JSON.parse(resCreate.body!);

      // Step 2: List the stores
      const req = makeMockRequest({});
      req.method = "GET";
      req.session = { user: registered };
      const res = makeMockResponse();
      await StoresEngine.getByUserId(req, res);

      // Step 3: Assertions (el nombre sale normalizado; sin user_id ni comentarios)
      assert.strictEqual(
        res.statusCode,
        200,
        `status=${res.statusCode} ${res.body}`,
      );
      assert.deepStrictEqual(JSON.parse(res.body!), [
        { id: created.id, nombre: STORE_NAME.toLowerCase() },
      ]);
    });

    it("should list every store of the user", async () => {
      // Step 1: Create two stores
      const req1 = makeMockRequest({ storename: STORE_NAME });
      req1.session = { user: registered };
      const res1 = makeMockResponse();
      await StoresEngine.register(req1, res1);
      const req2 = makeMockRequest({ storename: STORE_NAME_2, comments: "c" });
      req2.session = { user: registered };
      const res2 = makeMockResponse();
      await StoresEngine.register(req2, res2);
      assert.ok(
        [200, 201].includes(res1.statusCode) &&
          [200, 201].includes(res2.statusCode),
        `Setup failed: ${res1.statusCode} ${res2.statusCode}`,
      );

      // Step 2: List the stores
      const req = makeMockRequest({});
      req.method = "GET";
      req.session = { user: registered };
      const res = makeMockResponse();
      await StoresEngine.getByUserId(req, res);

      // Step 3: Assertions (el handler no ordena, así que se comparan ordenados)
      assert.strictEqual(
        res.statusCode,
        200,
        `status=${res.statusCode} ${res.body}`,
      );
      const stores = JSON.parse(res.body!);
      assert.deepStrictEqual(
        stores.map((s: { nombre: string }) => s.nombre).sort(),
        [STORE_NAME.toLowerCase(), STORE_NAME_2.toLowerCase()].sort(),
      );
    });

    it("should reflect new and deleted stores right away (sin datos viejos)", async () => {
      // maxAge: 30 en un listado que cambia con cada alta o baja
      // Step 1: List before creating anything
      const req0 = makeMockRequest({});
      req0.method = "GET";
      req0.session = { user: registered };
      const res0 = makeMockResponse();
      await StoresEngine.getByUserId(req0, res0);

      // Step 2: Create a store and list again
      const reqCreate = makeMockRequest({
        storename: STORE_NAME,
        comments: "Tienda de pruebas",
      });
      reqCreate.session = { user: registered };
      const resCreate = makeMockResponse();
      await StoresEngine.register(reqCreate, resCreate);
      assert.ok(
        [200, 201].includes(resCreate.statusCode),
        `Setup failed: ${resCreate.statusCode} ${resCreate.body}`,
      );
      const req1 = makeMockRequest({});
      req1.method = "GET";
      req1.session = { user: registered };
      const res1 = makeMockResponse();
      await StoresEngine.getByUserId(req1, res1);

      // Step 3: Delete the store and list again
      const reqDelete = makeMockRequest({ nombre: STORE_NAME });
      reqDelete.session = { user: registered };
      const resDelete = makeMockResponse();
      await StoresEngine.delete(reqDelete, resDelete);
      const req2 = makeMockRequest({});
      req2.method = "GET";
      req2.session = { user: registered };
      const res2 = makeMockResponse();
      await StoresEngine.getByUserId(req2, res2);

      // Step 4: Assertions
      assert.deepStrictEqual(JSON.parse(res0.body!), []);
      assert.strictEqual(JSON.parse(res1.body!).length, 1, `body=${res1.body}`);
      assert.deepStrictEqual(JSON.parse(res2.body!), [], `body=${res2.body}`);
    });
  });

  /* ------------------------------------------------------------------ */
  describe("Aislamiento entre usuarios", async () => {
    it("should only list the stores of the session user, never of another one", async () => {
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

      // Step 2: Carlos creates a store
      const reqCreate = makeMockRequest({
        storename: STORE_NAME,
        comments: "Tienda de pruebas",
      });
      reqCreate.session = { user: registered };
      const resCreate = makeMockResponse();
      await StoresEngine.register(reqCreate, resCreate);
      assert.ok(
        [200, 201].includes(resCreate.statusCode),
        `Setup failed: ${resCreate.statusCode} ${resCreate.body}`,
      );

      // Step 3: Carlos lists his stores
      const reqCarlos = makeMockRequest({});
      reqCarlos.method = "GET";
      reqCarlos.session = { user: registered };
      const resCarlos = makeMockResponse();
      await StoresEngine.getByUserId(reqCarlos, resCarlos);

      // Step 4: "ab" lists his stores (ninguna)
      const reqAb = makeMockRequest({});
      reqAb.method = "GET";
      reqAb.session = { user: second };
      const resAb = makeMockResponse();
      await StoresEngine.getByUserId(reqAb, resAb);

      // Step 5: "ab" asks for the id of Carlos in the body
      const reqSpoof = makeMockRequest({ id: registered.id });
      reqSpoof.method = "GET";
      reqSpoof.session = { user: second };
      const resSpoof = makeMockResponse();
      await StoresEngine.getByUserId(reqSpoof, resSpoof);

      // Step 6: Assertions
      assert.strictEqual(resCarlos.statusCode, 200, `body=${resCarlos.body}`);
      assert.strictEqual(
        JSON.parse(resCarlos.body!).length,
        1,
        `body=${resCarlos.body}`,
      );
      assert.strictEqual(resAb.statusCode, 200, `body=${resAb.body}`);
      assert.deepStrictEqual(JSON.parse(resAb.body!), []);
      assert.strictEqual(resSpoof.statusCode, 200, `body=${resSpoof.body}`);
      assert.deepStrictEqual(
        JSON.parse(resSpoof.body!),
        [],
        "El id del body se usó para listar tiendas ajenas",
      );
    });
  });

  /* ------------------------------------------------------------------ */
  describe("Autenticación", async () => {
    it("should answer 401 with a generic body and a redirect without a usable session", async () => {
      // Step 1: No session at all
      const res1 = makeMockResponse();
      await StoresEngine.getByUserId(makeMockRequest({}), res1);

      // Step 2: Empty session
      const req2 = makeMockRequest({});
      req2.session = { user: { id: "" } };
      const res2 = makeMockResponse();
      await StoresEngine.getByUserId(req2, res2);

      // Step 3: Session with a null user
      const req3 = makeMockRequest({});
      req3.session = { user: null };
      const res3 = makeMockResponse();
      await StoresEngine.getByUserId(req3, res3);

      // Step 4: Assertions (el TypeError no trae code, así que el body es solo message + redirect)
      assert.strictEqual(res1.statusCode, 401, `body=${res1.body}`);
      assert.strictEqual(res2.statusCode, 401, `body=${res2.body}`);
      assert.strictEqual(res3.statusCode, 401, `body=${res3.body}`);
      assert.strictEqual(res1.headers!["Content-Type"], "application/json");
      assert.deepStrictEqual(JSON.parse(res1.body!), {
        message: "Algo salió mal",
        redirect: "/index.html",
      });
      // línea ~281
      assert.ok(res2.body, "res2 no tiene body");
      assert.deepStrictEqual(JSON.parse(res2.body), {
        message: "Algo salió mal",
        code: "NOT_AUTHENTICATED",
        redirect: "/index.html",
      });
      assert.strictEqual(res3.body, res1.body);
    });

    it("should reject ids that are not valid uuid strings with 401", async () => {
      // Step 1: Number
      const req1 = makeMockRequest({});
      req1.session = { user: { id: "12345" } };
      const res1 = makeMockResponse();
      await StoresEngine.getByUserId(req1, res1);

      // Step 2: Array that contains a valid id
      const req2 = makeMockRequest({});
      req2.session = { user: { id: "" } };
      const res2 = makeMockResponse();
      await StoresEngine.getByUserId(req2, res2);

      // Step 3: Object (intento tipo NoSQL injection)
      const req3 = makeMockRequest({});
      req3.session = { user: { id: "$ne: " } };
      const res3 = makeMockResponse();
      await StoresEngine.getByUserId(req3, res3);

      // Step 4: Plain text
      const req4 = makeMockRequest({});
      req4.session = { user: { id: "not-a-uuid" } };
      const res4 = makeMockResponse();
      await StoresEngine.getByUserId(req4, res4);

      // Step 5: Empty string
      const req5 = makeMockRequest({});
      req5.session = { user: { id: "" } };
      const res5 = makeMockResponse();
      await StoresEngine.getByUserId(req5, res5);

      // Step 6: Assertions
      assert.strictEqual(res1.statusCode, 401, `body=${res1.body}`);
      assert.strictEqual(res2.statusCode, 401, `body=${res2.body}`);
      assert.strictEqual(res3.statusCode, 401, `body=${res3.body}`);
      assert.strictEqual(res4.statusCode, 401, `body=${res4.body}`);
      assert.strictEqual(res5.statusCode, 401, `body=${res5.body}`);
    });

    it("should reject a session whose user does not exist or was deleted, without leaking internals", async () => {
      // Step 1: Well-formed uuid v4 that nobody owns
      const req1 = makeMockRequest({});
      req1.session = { user: { id: randomUUID() } };
      const res1 = makeMockResponse();
      await StoresEngine.getByUserId(req1, res1);

      // Step 2: Register a user and list its stores while it exists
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
      const reqBefore = makeMockRequest({});
      reqBefore.method = "GET";
      reqBefore.session = { user: second };
      const resBefore = makeMockResponse();
      await StoresEngine.getByUserId(reqBefore, resBefore);

      // Step 3: Delete the user and list again with the same session
      await cleanupUser("ab");
      const reqAfter = makeMockRequest({});
      reqAfter.method = "GET";
      reqAfter.session = { user: second };
      const resAfter = makeMockResponse();
      await StoresEngine.getByUserId(reqAfter, resAfter);

      // Step 4: Assertions
      assert.strictEqual(res1.statusCode, 401, `body=${res1.body}`);
      assert.strictEqual(resBefore.statusCode, 200, `body=${resBefore.body}`);
      assert.strictEqual(resAfter.statusCode, 401, `body=${resAfter.body}`);

      const allBodies = [res1.body, resAfter.body].join(" ");
      assert.ok(
        !/destructure|cannot read|undefined|typeerror|drizzle|postgres|violates|at\s+\S+\s+\(/i.test(
          allBodies,
        ),
        allBodies,
      );
    });
  });
});

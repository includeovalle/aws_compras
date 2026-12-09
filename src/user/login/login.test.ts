import { describe, it, before, after } from "node:test";
import assert from "node:assert";
import { makeMockRequest, makeMockResponse, newUser, cleanupUser } from "#lib";
import { LoggerSingleton } from "#singleton";
import { UserEngine } from "#src";

describe("User Engine: Login", async () => {
  let registered: { id: string; nombre: string; role: string };

  // Cleanup before and after to ensure a fresh state
  before(async () => {
    await cleanupUser(newUser.nombre);
    await cleanupUser("ab");

    // Setup: el usuario con el que se prueba el login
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
    it("should log in a registered user and return 301 with user + accessToken", async () => {
      LoggerSingleton.logInfo({ message: "STARTING TEST" });
      // Step 1: Login
      const req = makeMockRequest({
        username: newUser.nombre,
        password: newUser.password,
      });
      const res = makeMockResponse();
      await UserEngine.login(req, res);
      assert.strictEqual(
        res.statusCode,
        301,
        `Login failed: ${res.statusCode} ${res.body}`,
      );

      // Step 2: Response shape (el mismo usuario que creó el register)
      const { user, accessToken } = JSON.parse(res.body!);
      assert.strictEqual(user.id, registered.id);
      assert.strictEqual(user.nombre, registered.nombre);
      assert.strictEqual(user.role, registered.role);
      assert.strictEqual(typeof accessToken, "string");

      // Step 3: Password is never returned
      assert.ok(!("password" in user));
      assert.ok(!res.body!.includes(newUser.password));

      // Step 4: Token payload carries id, nombre and role
      const payload = JSON.parse(
        Buffer.from(accessToken.split(".")[1], "base64url").toString(),
      );
      assert.strictEqual(payload.id, user.id);
      assert.strictEqual(payload.nombre, user.nombre);
      assert.strictEqual(payload.role, user.role);

      LoggerSingleton.logInfo({ message: "Login simulado completado" });
    });
  });

  /* ------------------------------------------------------------------ */
  describe("Credenciales incorrectas", async () => {
    it("should reject a wrong password and the same password in a different case", async () => {
      // Step 1: Wrong password
      const resWrong = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre,
          password: "wrong-password-123",
        }),
        resWrong,
      );

      // Step 2: Right password in uppercase
      const resUpper = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre,
          password: newUser.password.toUpperCase(),
        }),
        resUpper,
      );

      // Step 3: Right nombre in lowercase (eq() exacto; si falla, la columna ignora mayúsculas)
      const resLower = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre.toLowerCase(),
          password: newUser.password,
        }),
        resLower,
      );

      // Step 4: Assertions
      assert.strictEqual(resWrong.statusCode, 401, `body=${resWrong.body}`);
      assert.ok(!("accessToken" in JSON.parse(resWrong.body!)));
      assert.strictEqual(resUpper.statusCode, 401, `body=${resUpper.body}`);
      assert.ok(!("accessToken" in JSON.parse(resUpper.body!)));
      assert.strictEqual(resLower.statusCode, 401, `body=${resLower.body}`);
      assert.ok(!("accessToken" in JSON.parse(resLower.body!)));
    });

    it("should answer every failure with the same generic message (no user enumeration)", async () => {
      // Step 1: Existing user, wrong password
      const resWrongPass = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre,
          password: "wrong-password-123",
        }),
        resWrongPass,
      );

      // Step 2: Nonexistent user, well-formed password
      const resNoUser = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: "NoExisteNadie",
          password: newUser.password,
        }),
        resNoUser,
      );

      // Step 3: Invalid input (nombre demasiado corto)
      const resInvalid = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: "a", password: newUser.password }),
        resInvalid,
      );

      // Step 4: Assertions
      assert.strictEqual(resWrongPass.statusCode, 401);
      assert.strictEqual(resNoUser.statusCode, 401);
      assert.strictEqual(resInvalid.statusCode, 401);
      assert.deepStrictEqual(JSON.parse(resWrongPass.body!), {
        message: "Algo salió mal",
      });
      assert.strictEqual(resNoUser.body, resWrongPass.body);
      assert.strictEqual(resInvalid.body, resWrongPass.body);
    });

    it("should not authenticate a user with another user's password", async () => {
      // Step 1: Register a second user with a different password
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

      // Step 2: Carlos with the password of "ab"
      const resCarlos = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: newUser.nombre, password: "otherPass456" }),
        resCarlos,
      );

      // Step 3: "ab" with the password of Carlos
      const resAb = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: "ab", password: newUser.password }),
        resAb,
      );

      // Step 4: "ab" with its own password (sanity check)
      const resAbOk = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: "ab", password: "otherPass456" }),
        resAbOk,
      );
      await cleanupUser("ab");

      // Step 5: Assertions
      assert.strictEqual(resCarlos.statusCode, 401);
      assert.strictEqual(resAb.statusCode, 401);
      assert.strictEqual(resAbOk.statusCode, 301, `body=${resAbOk.body}`);
    });

    it("should reject a user that was deleted after registering", async () => {
      // Step 1: Register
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

      // Step 2: Login works while the user exists
      const resBefore = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: "ab", password: newUser.password }),
        resBefore,
      );

      // Step 3: Delete the user and try again
      await cleanupUser("ab");
      const resAfter = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: "ab", password: newUser.password }),
        resAfter,
      );

      // Step 4: Assertions
      assert.strictEqual(resBefore.statusCode, 301, `body=${resBefore.body}`);
      assert.strictEqual(resAfter.statusCode, 401, `body=${resAfter.body}`);
    });

    it("should NOT trim nombre or password (el login no pasa por structureBodyUrl)", async () => {
      // Step 1: Nombre with surrounding spaces
      const resNombre = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: ` ${newUser.nombre} `,
          password: newUser.password,
        }),
        resNombre,
      );

      // Step 2: Password with surrounding spaces
      const resPassword = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre,
          password: ` ${newUser.password} `,
        }),
        resPassword,
      );

      // Step 3: Assertions
      assert.strictEqual(resNombre.statusCode, 401, `body=${resNombre.body}`);
      assert.strictEqual(
        resPassword.statusCode,
        401,
        `body=${resPassword.body}`,
      );
    });
  });

  /* ------------------------------------------------------------------ */
  describe("Validación de entrada", async () => {
    it("should reject a nombre shorter than 2 chars or missing", async () => {
      // Step 1: One char
      const res1 = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: "a", password: newUser.password }),
        res1,
      );

      // Step 2: Only spaces (aquí no se recortan, pero trim().length < 2)
      const res2 = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: "   ", password: newUser.password }),
        res2,
      );

      // Step 3: Missing username
      const res3 = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ password: newUser.password }),
        res3,
      );

      // Step 4: Assertions
      assert.strictEqual(res1.statusCode, 401, `body=${res1.body}`);
      assert.strictEqual(res2.statusCode, 401, `body=${res2.body}`);
      assert.strictEqual(res3.statusCode, 401, `body=${res3.body}`);
    });

    it("should reject a password shorter than 7 chars or missing", async () => {
      // Step 1: 6 chars
      const res1 = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: newUser.nombre, password: "abcdef" }),
        res1,
      );

      // Step 2: Missing password
      const res2 = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: newUser.nombre }),
        res2,
      );

      // Step 3: Assertions
      assert.strictEqual(res1.statusCode, 401, `body=${res1.body}`);
      assert.strictEqual(res2.statusCode, 401, `body=${res2.body}`);
    });

    it("should reject nombre and password that are not strings", async () => {
      // Step 1: nombre as object (intento tipo NoSQL injection)
      const resObject = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: { $ne: "" },
          password: newUser.password,
        }),
        resObject,
      );

      // Step 2: nombre as array
      const resArray = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: [newUser.nombre],
          password: newUser.password,
        }),
        resArray,
      );

      // Step 3: password as number
      const resNumber = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: newUser.nombre, password: 12345678 }),
        resNumber,
      );

      // Step 4: password as array
      const resPassArray = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre,
          password: [newUser.password],
        }),
        resPassArray,
      );

      // Step 5: Assertions
      assert.strictEqual(resObject.statusCode, 401, `body=${resObject.body}`);
      assert.strictEqual(resArray.statusCode, 401, `body=${resArray.body}`);
      assert.strictEqual(resNumber.statusCode, 401, `body=${resNumber.body}`);
      assert.strictEqual(
        resPassArray.statusCode,
        401,
        `body=${resPassArray.body}`,
      );
    });

    it("should reject unsafe nombre and password: control chars, SQL comments and HTML", async () => {
      // Step 1: Control character in nombre
      const resControl = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: "a\u0000b", password: newUser.password }),
        resControl,
      );

      // Step 2: SQL comment in nombre
      const resSql = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: "Juan--Perez",
          password: newUser.password,
        }),
        resSql,
      );

      // Step 3: HTML in nombre
      const resHtml = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: "<b>", password: newUser.password }),
        resHtml,
      );

      // Step 4: SQL comment in password
      const resPassSql = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre,
          password: "my--secret1",
        }),
        resPassSql,
      );

      // Step 5: HTML in password
      const resPassHtml = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre,
          password: "a<b>cdefg",
        }),
        resPassHtml,
      );

      // Step 6: Assertions
      assert.strictEqual(resControl.statusCode, 401, `body=${resControl.body}`);
      assert.strictEqual(resSql.statusCode, 401, `body=${resSql.body}`);
      assert.strictEqual(resHtml.statusCode, 401, `body=${resHtml.body}`);
      assert.strictEqual(resPassSql.statusCode, 401, `body=${resPassSql.body}`);
      assert.strictEqual(
        resPassHtml.statusCode,
        401,
        `body=${resPassHtml.body}`,
      );
    });

    it("should not authenticate with SQL injection payloads that pass validation", async () => {
      // Step 1: Payload in nombre
      const resNombre = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: `${newUser.nombre}' OR '1'='1`,
          password: newUser.password,
        }),
        resNombre,
      );

      // Step 2: Payload in password
      const resPassword = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre,
          password: "' OR '1'='1",
        }),
        resPassword,
      );

      // Step 3: The system still works afterwards
      const resOk = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre,
          password: newUser.password,
        }),
        resOk,
      );

      // Step 4: Assertions
      assert.strictEqual(resNombre.statusCode, 401, `body=${resNombre.body}`);
      assert.strictEqual(
        resPassword.statusCode,
        401,
        `body=${resPassword.body}`,
      );
      assert.strictEqual(resOk.statusCode, 301, `body=${resOk.body}`);
    });

    it("should reject over-long input without reaching a server error", async () => {
      // Step 1: nombre over 50.000 chars
      const resLongNombre = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: "x".repeat(50_001),
          password: newUser.password,
        }),
        resLongNombre,
      );

      // Step 2: nombre over the column size (31 chars) pero válido para Validation
      const resColumn = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: "x".repeat(31),
          password: newUser.password,
        }),
        resColumn,
      );

      // Step 3: password over 50.000 chars
      const resLongPass = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre,
          password: "a".repeat(50_001),
        }),
        resLongPass,
      );

      // Step 4: Assertions
      assert.strictEqual(
        resLongNombre.statusCode,
        401,
        `body=${resLongNombre.body}`,
      );
      assert.strictEqual(resColumn.statusCode, 401, `body=${resColumn.body}`);
      assert.strictEqual(
        resLongPass.statusCode,
        401,
        `body=${resLongPass.body}`,
      );
    });
  });

  /* ------------------------------------------------------------------ */
  describe("Body", async () => {
    it("should reject bodies that are not objects or are empty", async () => {
      // Step 1: null (la desestructuración lanza TypeError dentro del try)
      const reqNull = makeMockRequest({});
      reqNull.body = null as never;
      const resNull = makeMockResponse();
      await UserEngine.login(reqNull, resNull);

      // Step 2: undefined
      const reqUndefined = makeMockRequest({});
      reqUndefined.body = undefined as never;
      const resUndefined = makeMockResponse();
      await UserEngine.login(reqUndefined, resUndefined);

      // Step 3: array
      const reqArray = makeMockRequest({});
      reqArray.body = [] as never;
      const resArray = makeMockResponse();
      await UserEngine.login(reqArray, resArray);

      // Step 4: empty object
      const resEmpty = makeMockResponse();
      await UserEngine.login(makeMockRequest({}), resEmpty);

      // Step 5: Assertions (todos devuelven el mismo mensaje genérico)
      assert.strictEqual(resNull.statusCode, 401, `body=${resNull.body}`);
      assert.strictEqual(
        resUndefined.statusCode,
        401,
        `body=${resUndefined.body}`,
      );
      assert.strictEqual(resArray.statusCode, 401, `body=${resArray.body}`);
      assert.strictEqual(resEmpty.statusCode, 401, `body=${resEmpty.body}`);
      assert.deepStrictEqual(JSON.parse(resNull.body!), {
        message: "Algo salió mal",
      });
    });

    it("should require username/password and reject the register-style field names", async () => {
      // Step 1: username1 / password1 (los campos del register)
      const resRegisterStyle = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username1: newUser.nombre,
          password1: newUser.password,
        }),
        resRegisterStyle,
      );

      // Step 2: nombre / password (la columna, no el campo del body)
      const resNombreKey = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          nombre: newUser.nombre,
          password: newUser.password,
        }),
        resNombreKey,
      );

      // Step 3: Assertions
      assert.strictEqual(
        resRegisterStyle.statusCode,
        401,
        `body=${resRegisterStyle.body}`,
      );
      assert.strictEqual(
        resNombreKey.statusCode,
        401,
        `body=${resNombreKey.body}`,
      );
    });

    it("should ignore extra fields (role, id, __proto__) and not let them change the result", async () => {
      // Step 1: role / id / isAdmin en el body
      const zero = "00000000-0000-0000-0000-000000000000";
      const resExtra = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre,
          password: newUser.password,
          role: "admin",
          id: zero,
          isAdmin: true,
        }),
        resExtra,
      );
      assert.strictEqual(
        resExtra.statusCode,
        301,
        `status=${resExtra.statusCode} ${resExtra.body}`,
      );
      const { user } = JSON.parse(resExtra.body!);
      assert.strictEqual(user.role, registered.role);
      assert.strictEqual(user.id, registered.id);

      // Step 2: __proto__ / constructor.prototype no contaminan Object.prototype
      const raw = JSON.parse(
        `{"username":"${newUser.nombre}","password":"${newUser.password}","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}`,
      );
      const resProto = makeMockResponse();
      await UserEngine.login(makeMockRequest(raw), resProto);
      assert.strictEqual(
        resProto.statusCode,
        301,
        `status=${resProto.statusCode} ${resProto.body}`,
      );
      assert.strictEqual(({} as any).polluted, undefined);
    });
  });
});

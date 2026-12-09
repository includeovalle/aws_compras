import { describe, it, before, after } from "node:test";
import assert from "node:assert";
import { makeMockRequest, makeMockResponse, newUser, cleanupUser } from "#lib";
import { LoggerSingleton } from "#singleton";
import { UserEngine } from "#src";

describe("User Engine: Register", async () => {
  // Cleanup before and after to ensure a fresh state
  before(async () => {
    await cleanupUser(newUser.nombre);
    await cleanupUser("ab");
  });
  after(async () => {
    await cleanupUser(newUser.nombre);
    await cleanupUser("ab");
  });

  /* ------------------------------------------------------------------ */
  describe("Happy path", async () => {
    it("should register a user, return user + accessToken and never leak the password", async () => {
      LoggerSingleton.logInfo({ message: "STARTING TEST" });
      // Step 1: Register
      const req = makeMockRequest({
        username1: newUser.nombre,
        password1: newUser.password,
      });
      const res = makeMockResponse();
      await UserEngine.register(req, res);
      assert.strictEqual(
        res.statusCode,
        201,
        `Registration failed: ${res.statusCode} ${res.body}`,
      );

      // Step 2: Response shape
      const { user, accessToken } = JSON.parse(res.body!);
      await cleanupUser(user.nombre);
      assert.ok(user.id);
      assert.strictEqual(user.nombre, newUser.nombre);
      assert.ok(user.role);
      assert.strictEqual(typeof accessToken, "string");

      // Step 3: Password is never returned
      assert.ok(!("password" in user));
      assert.ok(!res.body!.includes(newUser.password));

      // Step 4: Token payload carries the same id and role as the user
      const payload = JSON.parse(
        Buffer.from(accessToken.split(".")[1], "base64url").toString(),
      );
      assert.strictEqual(payload.id, user.id);
      assert.strictEqual(payload.role, user.role);

      LoggerSingleton.logInfo({ message: "Registro simulado completado" });
    });

    it("should ignore role / id / isAdmin sent in the body (mass assignment)", async () => {
      const zero = "00000000-0000-0000-0000-000000000000";
      const req = makeMockRequest({
        username1: newUser.nombre,
        password1: newUser.password,
        role: "admin",
        id: zero,
        isAdmin: true,
      });
      const res = makeMockResponse();
      await UserEngine.register(req, res);
      assert.strictEqual(
        res.statusCode,
        201,
        `status=${res.statusCode} ${res.body}`,
      );

      const { user } = JSON.parse(res.body!);
      await cleanupUser(user.nombre);
      assert.notStrictEqual(user.role, "admin");
      assert.notStrictEqual(user.id, zero);
    });

    it("should let the registered user log in and reject a wrong password", async () => {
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
      const { user } = JSON.parse(resRegister.body!);

      // Step 2: Login with the same credentials
      const resOk = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre,
          password: newUser.password,
        }),
        resOk,
      );

      // Step 3: Login with a wrong password
      const resBad = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre,
          password: "wrong-password-123",
        }),
        resBad,
      );
      await cleanupUser(user.nombre);

      // Step 4: Assertions
      assert.strictEqual(
        resOk.statusCode,
        301,
        `Login failed: ${resOk.statusCode} ${resOk.body}`,
      );
      const loginBody = JSON.parse(resOk.body!);
      assert.strictEqual(loginBody.user.id, user.id);
      assert.strictEqual(loginBody.user.nombre, user.nombre);
      assert.strictEqual(loginBody.user.role, user.role);
      assert.strictEqual(typeof loginBody.accessToken, "string");

      assert.strictEqual(resBad.statusCode, 401);
      const badBody = JSON.parse(resBad.body!);
      assert.strictEqual(badBody.message, "Algo salió mal");
      assert.ok(!("accessToken" in badBody));
    });
  });

  /* ------------------------------------------------------------------ */
  describe("nombre", async () => {
    it("should reject a nombre shorter than 2 chars once trimmed", async () => {
      // Step 1: One char
      const res1 = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: "a", password1: newUser.password }),
        res1,
      );

      // Step 2: Only spaces (structureBodyUrl trims it to "" and drops the field)
      const res2 = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: "   ", password1: newUser.password }),
        res2,
      );

      // Step 3: Assertions
      assert.strictEqual(res1.statusCode, 400, `body=${res1.body}`);
      assert.strictEqual(
        JSON.parse(res1.body!).error,
        "El nombre es obligatorio",
      );
      assert.strictEqual(res2.statusCode, 400, `body=${res2.body}`);
      assert.strictEqual(
        JSON.parse(res2.body!).error,
        "El nombre es obligatorio",
      );
      assert.ok(!("user" in JSON.parse(res2.body!)));
      assert.ok(!("accessToken" in JSON.parse(res2.body!)));
    });

    it("should reject a nombre that is not a string", async () => {
      // structureBodyUrl descarta todo lo que no sea string o number
      // Step 1: Number
      const res1 = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: 12345, password1: newUser.password }),
        res1,
      );

      // Step 2: Array
      const res2 = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: ["ab"], password1: newUser.password }),
        res2,
      );

      // Step 3: Assertions
      assert.strictEqual(res1.statusCode, 400, `body=${res1.body}`);
      assert.strictEqual(
        JSON.parse(res1.body!).error,
        "El nombre es obligatorio",
      );
      assert.strictEqual(res2.statusCode, 400, `body=${res2.body}`);
      assert.strictEqual(
        JSON.parse(res2.body!).error,
        "El nombre es obligatorio",
      );
    });

    it("should reject unsafe nombre: control chars, SQL comments and HTML", async () => {
      // Step 1: Control character (byte nulo)
      const resControl = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: "a\u0000b", password1: newUser.password }),
        resControl,
      );

      // Step 2: SQL comment
      const resSql = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({
          username1: "Juan--Perez",
          password1: newUser.password,
        }),
        resSql,
      );

      // Step 3: HTML
      const resHtml = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: "<b>", password1: newUser.password }),
        resHtml,
      );

      // Step 4: Assertions (basicSanitize usa la LLAVE del campo en el mensaje)
      assert.strictEqual(resControl.statusCode, 400, `body=${resControl.body}`);
      assert.strictEqual(
        JSON.parse(resControl.body!).error,
        "Caracteres inválidos detectados en username1",
      );
      assert.strictEqual(resSql.statusCode, 400, `body=${resSql.body}`);
      assert.strictEqual(
        JSON.parse(resSql.body!).error,
        "Carácter inválido o intento de inyección detectado en username1",
      );
      assert.strictEqual(resHtml.statusCode, 400, `body=${resHtml.body}`);
      assert.strictEqual(
        JSON.parse(resHtml.body!).error,
        "Contenido HTML no permitido en username1",
      );
    });

    it("should reject a nombre over 50.000 chars", async () => {
      const res = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({
          username1: "x".repeat(50_001),
          password1: newUser.password,
        }),
        res,
      );

      assert.strictEqual(res.statusCode, 400, `body=${res.body}`);
      assert.strictEqual(
        JSON.parse(res.body!).error,
        "El username1 excede la longitud permitida",
      );
    });

    it("should accept a 2 char nombre, store it trimmed and log in only with the trimmed one", async () => {
      // El register recorta (structureBodyUrl); el login NO pasa por structureBodyUrl
      // Step 1: Register with surrounding spaces
      const resRegister = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: "  ab  ", password1: newUser.password }),
        resRegister,
      );
      assert.strictEqual(
        resRegister.statusCode,
        201,
        `status=${resRegister.statusCode} ${resRegister.body}`,
      );
      const { user } = JSON.parse(resRegister.body!);

      // Step 2: Login with the trimmed nombre
      const resTrimmed = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: "ab", password: newUser.password }),
        resTrimmed,
      );

      // Step 3: Login with the exact string used at register
      const resRaw = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: "  ab  ", password: newUser.password }),
        resRaw,
      );
      await cleanupUser(user.nombre);

      // Step 4: Assertions
      assert.strictEqual(user.nombre, "ab");
      assert.strictEqual(resTrimmed.statusCode, 301);
      assert.strictEqual(resRaw.statusCode, 401);
    });
  });

  /* ------------------------------------------------------------------ */
  describe("password", async () => {
    it("should reject a password shorter than 7 chars once trimmed", async () => {
      // Step 1: 6 chars
      const res1 = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: newUser.nombre, password1: "abcdef" }),
        res1,
      );

      // Step 2: 7 spaces (se recortan a "" y el campo se descarta)
      const res2 = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: newUser.nombre, password1: "       " }),
        res2,
      );

      // Step 3: Assertions
      assert.strictEqual(res1.statusCode, 400, `body=${res1.body}`);
      assert.strictEqual(
        JSON.parse(res1.body!).error,
        "La contraseña debe tener al menos 7 caracteres",
      );
      assert.strictEqual(res2.statusCode, 400, `body=${res2.body}`);
      assert.strictEqual(
        JSON.parse(res2.body!).error,
        "La contraseña debe tener al menos 7 caracteres",
      );
    });

    it("should reject a password that is not a string", async () => {
      // Step 1: Number
      const res1 = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: newUser.nombre, password1: 12345678 }),
        res1,
      );

      // Step 2: Array
      const res2 = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: newUser.nombre, password1: ["abcdefgh"] }),
        res2,
      );

      // Step 3: Assertions
      assert.strictEqual(res1.statusCode, 400, `body=${res1.body}`);
      assert.strictEqual(
        JSON.parse(res1.body!).error,
        "La contraseña debe tener al menos 7 caracteres",
      );
      assert.strictEqual(res2.statusCode, 400, `body=${res2.body}`);
      assert.strictEqual(
        JSON.parse(res2.body!).error,
        "La contraseña debe tener al menos 7 caracteres",
      );
    });

    it("should reject unsafe password: control chars, SQL comments, HTML and over 50.000 chars", async () => {
      // Step 1: Control character
      const resControl = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({
          username1: newUser.nombre,
          password1: "\x01abcdefg",
        }),
        resControl,
      );

      // Step 2: SQL comment (un password legítimo con "--" también se rechaza)
      const resSql = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({
          username1: newUser.nombre,
          password1: "my--secret1",
        }),
        resSql,
      );

      // Step 3: HTML
      const resHtml = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({
          username1: newUser.nombre,
          password1: "a<b>cdefg",
        }),
        resHtml,
      );

      // Step 4: Length
      const resLong = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({
          username1: newUser.nombre,
          password1: "a".repeat(50_001),
        }),
        resLong,
      );

      // Step 5: Assertions
      assert.strictEqual(resControl.statusCode, 400, `body=${resControl.body}`);
      assert.strictEqual(
        JSON.parse(resControl.body!).error,
        "Caracteres inválidos detectados en password1",
      );
      assert.strictEqual(resSql.statusCode, 400, `body=${resSql.body}`);
      assert.strictEqual(
        JSON.parse(resSql.body!).error,
        "Carácter inválido o intento de inyección detectado en password1",
      );
      assert.strictEqual(resHtml.statusCode, 400, `body=${resHtml.body}`);
      assert.strictEqual(
        JSON.parse(resHtml.body!).error,
        "Contenido HTML no permitido en password1",
      );
      assert.strictEqual(resLong.statusCode, 400, `body=${resLong.body}`);
      assert.strictEqual(
        JSON.parse(resLong.body!).error,
        "El password1 excede la longitud permitida",
      );
    });

    it("should accept a 7 char password, store it trimmed and log in only with the trimmed one", async () => {
      // El register recorta (structureBodyUrl); el login NO pasa por structureBodyUrl
      // Step 1: Register with surrounding spaces (7 chars once trimmed)
      const resRegister = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: newUser.nombre, password1: " abcdefg " }),
        resRegister,
      );
      assert.strictEqual(
        resRegister.statusCode,
        201,
        `status=${resRegister.statusCode} ${resRegister.body}`,
      );

      // Step 2: Login with the trimmed password
      const resTrimmed = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: newUser.nombre, password: "abcdefg" }),
        resTrimmed,
      );

      // Step 3: Login with the exact string used at register
      const resRaw = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: newUser.nombre, password: " abcdefg " }),
        resRaw,
      );
      await cleanupUser(newUser.nombre);

      // Step 4: Assertions
      assert.strictEqual(resTrimmed.statusCode, 301);
      assert.strictEqual(resRaw.statusCode, 401);
    });
  });

  /* ------------------------------------------------------------------ */
  describe("Orden de evaluación y campos extra", async () => {
    it("should sanitize every field first, then validate nombre, then password, all before the duplicate check", async () => {
      // Step 1: nombre y password demasiado cortos → gana nombre
      const res1 = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: "a", password1: "abc" }),
        res1,
      );

      // Step 2: nombre corto + HTML en el password → gana la sanitización del password
      const res2 = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: "a", password1: "a<b>cdefg" }),
        res2,
      );

      // Step 3: nombre duplicado + password corto → gana el error de password
      const resFirst = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({
          username1: newUser.nombre,
          password1: newUser.password,
        }),
        resFirst,
      );
      assert.strictEqual(
        resFirst.statusCode,
        201,
        `status=${resFirst.statusCode} ${resFirst.body}`,
      );
      const res3 = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: newUser.nombre, password1: "abc" }),
        res3,
      );
      await cleanupUser(newUser.nombre);

      // Step 4: Assertions
      assert.strictEqual(
        JSON.parse(res1.body!).error,
        "El nombre es obligatorio",
      );
      assert.strictEqual(
        JSON.parse(res2.body!).error,
        "Contenido HTML no permitido en password1",
      );
      assert.strictEqual(
        JSON.parse(res3.body!).error,
        "La contraseña debe tener al menos 7 caracteres",
      );
    });

    it("should sanitize extra fields too, but ignore empty or non string/number ones", async () => {
      // Step 1: Extra field with SQL comment
      const res1 = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({
          username1: newUser.nombre,
          password1: newUser.password,
          role: "admin--x",
        }),
        res1,
      );

      // Step 2: Extra field with HTML
      const res2 = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({
          username1: newUser.nombre,
          password1: newUser.password,
          bio: "<b>hola</b>",
        }),
        res2,
      );

      // Step 3: Empty / array / object / null extras are ignored
      const res3 = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({
          username1: newUser.nombre,
          password1: newUser.password,
          vacio: "",
          arreglo: ["<b>", "a--b"],
          objeto: { x: "<script>" },
          nulo: null,
        }),
        res3,
      );
      if (res3.statusCode === 201) await cleanupUser(newUser.nombre);

      // Step 4: Assertions
      assert.strictEqual(res1.statusCode, 400, `body=${res1.body}`);
      assert.strictEqual(
        JSON.parse(res1.body!).error,
        "Carácter inválido o intento de inyección detectado en role",
      );
      assert.strictEqual(res2.statusCode, 400, `body=${res2.body}`);
      assert.strictEqual(
        JSON.parse(res2.body!).error,
        "Contenido HTML no permitido en bio",
      );
      assert.strictEqual(res3.statusCode, 201, `body=${res3.body}`);
    });
  });

  /* ------------------------------------------------------------------ */
  describe("Duplicate constraints", async () => {
    it("should prevent registering two users with the same nombre and keep the original credentials", async () => {
      // Step 1: Register first user (Success)
      const res1 = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({
          username1: newUser.nombre,
          password1: newUser.password,
        }),
        res1,
      );
      assert.strictEqual(res1.statusCode, 201, "First user should be created");

      // Step 2: Register second user (Duplicate nombre, different password)
      LoggerSingleton.logInfo({
        message: "Attempting to register duplicate nombre...",
      });
      const res2 = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({
          username1: newUser.nombre,
          password1: "otherPass456",
        }),
        res2,
      );

      // Step 3: Same nombre with a trailing space (structureBodyUrl lo recorta)
      const resSpace = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({
          username1: newUser.nombre + " ",
          password1: "otherPass456",
        }),
        resSpace,
      );

      // Step 4: Which credentials survived? (antes de asertar, para que el cleanup siempre corra)
      const resOrig = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({
          username: newUser.nombre,
          password: newUser.password,
        }),
        resOrig,
      );
      const resOther = makeMockResponse();
      await UserEngine.login(
        makeMockRequest({ username: newUser.nombre, password: "otherPass456" }),
        resOther,
      );
      await cleanupUser(newUser.nombre);

      // Step 5: Assertions — expect failure (4xx), definitely NOT 200/201
      assert.notStrictEqual(res2.statusCode, 200, "Should NOT return 200");
      assert.notStrictEqual(res2.statusCode, 201, "Should NOT return 201");
      assert.ok(res2.statusCode >= 400 && res2.statusCode < 500);
      const body = JSON.parse(res2.body!);
      assert.strictEqual(typeof body.error, "string");
      assert.strictEqual(typeof body.code, "string");
      assert.ok(!("user" in body));
      assert.ok(!("accessToken" in body));
      LoggerSingleton.logInfo({
        message: `Conflict caught correctly: ${body.error}`,
      });

      assert.ok(resSpace.statusCode >= 400 && resSpace.statusCode < 500);
      assert.strictEqual(
        resOrig.statusCode,
        301,
        "Original password should still work",
      );
      assert.strictEqual(
        resOther.statusCode,
        401,
        "Second password should NOT work",
      );
    });

    it("should allow only ONE winner on concurrent registers with the same nombre", async () => {
      // Falla si falta UNIQUE en users.nombre (el SELECT + INSERT no es atómico)
      // Step 1: Fire 5 concurrent registers, each with a different password
      const res0 = makeMockResponse();
      const res1 = makeMockResponse();
      const res2 = makeMockResponse();
      const res3 = makeMockResponse();
      const res4 = makeMockResponse();
      await Promise.all([
        UserEngine.register(
          makeMockRequest({
            username1: newUser.nombre,
            password1: "concurrentPass0-1",
          }),
          res0,
        ),
        UserEngine.register(
          makeMockRequest({
            username1: newUser.nombre,
            password1: "concurrentPass1-1",
          }),
          res1,
        ),
        UserEngine.register(
          makeMockRequest({
            username1: newUser.nombre,
            password1: "concurrentPass2-1",
          }),
          res2,
        ),
        UserEngine.register(
          makeMockRequest({
            username1: newUser.nombre,
            password1: "concurrentPass3-1",
          }),
          res3,
        ),
        UserEngine.register(
          makeMockRequest({
            username1: newUser.nombre,
            password1: "concurrentPass4-1",
          }),
          res4,
        ),
      ]);

      // Step 2: Count how many of the 5 passwords actually work
      const logins = await Promise.all(
        [0, 1, 2, 3, 4].map(async (i) => {
          const resLogin = makeMockResponse();
          await UserEngine.login(
            makeMockRequest({
              username: newUser.nombre,
              password: `concurrentPass${i}-1`,
            }),
            resLogin,
          );
          return resLogin.statusCode;
        }),
      );
      await cleanupUser(newUser.nombre);

      // Step 3: Exactly one 201 and exactly one valid credential
      const winners = [res0, res1, res2, res3, res4].filter(
        (r) => r.statusCode === 201,
      );
      assert.strictEqual(winners.length, 1, `winners=${winners.length}`);
      assert.strictEqual(
        logins.filter((s) => s === 301).length,
        1,
        `valid credentials=${logins.filter((s) => s === 301).length}`,
      );
    });
  });

  /* ------------------------------------------------------------------ */
  describe("Body y manejo de errores", async () => {
    it("should reject bodies that are not objects or miss a field", async () => {
      // structureBodyUrl devuelve {} para un body inválido: falla como campo faltante
      // Step 1: null
      const reqNull = makeMockRequest({});
      reqNull.body = null as never;
      const resNull = makeMockResponse();
      await UserEngine.register(reqNull, resNull);

      // Step 2: array
      const reqArray = makeMockRequest({});
      reqArray.body = [] as never;
      const resArray = makeMockResponse();
      await UserEngine.register(reqArray, resArray);

      // Step 3: empty object
      const resEmpty = makeMockResponse();
      await UserEngine.register(makeMockRequest({}), resEmpty);

      // Step 4: missing password1
      const resNoPass = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: newUser.nombre }),
        resNoPass,
      );

      // Step 5: Assertions (todo error trae { error, code } y nunca user/accessToken)
      assert.strictEqual(resNull.statusCode, 400, `body=${resNull.body}`);
      assert.strictEqual(
        JSON.parse(resNull.body!).error,
        "El nombre es obligatorio",
      );
      assert.strictEqual(resArray.statusCode, 400, `body=${resArray.body}`);
      assert.strictEqual(
        JSON.parse(resArray.body!).error,
        "El nombre es obligatorio",
      );
      assert.strictEqual(resEmpty.statusCode, 400, `body=${resEmpty.body}`);
      const emptyBody = JSON.parse(resEmpty.body!);
      assert.strictEqual(emptyBody.error, "El nombre es obligatorio");
      assert.strictEqual(typeof emptyBody.code, "string");
      assert.ok(!("user" in emptyBody));
      assert.ok(!("accessToken" in emptyBody));
      assert.strictEqual(resNoPass.statusCode, 400, `body=${resNoPass.body}`);
      assert.strictEqual(
        JSON.parse(resNoPass.body!).error,
        "La contraseña debe tener al menos 7 caracteres",
      );
    });

    it("should not pollute Object.prototype with __proto__ / constructor.prototype", async () => {
      const raw = JSON.parse(
        `{"username1":"${newUser.nombre}","password1":"${newUser.password}","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}`,
      );
      const res = makeMockResponse();
      await UserEngine.register(makeMockRequest(raw), res);
      if (res.statusCode === 201)
        await cleanupUser(JSON.parse(res.body!).user.nombre);

      assert.strictEqual(({} as any).polluted, undefined);
    });

    it("should not leak stack traces, SQL or table names in validation errors", async () => {
      const res = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: newUser.nombre }),
        res,
      );

      assert.ok(!/at\s+\S+\s+\(/.test(res.body!), "looks like a stack trace");
      assert.ok(!/select|insert|drizzle|postgres|users/i.test(res.body!));
    });

    it("should not leak DB errors when a 50.000 chars nombre reaches the database", async () => {
      // Pasa sanitize y Validation (el límite es > 50.000), así que llega al INSERT
      const res = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({
          username1: "x".repeat(50_000),
          password1: newUser.password,
        }),
        res,
      );
      if (res.statusCode === 201)
        await cleanupUser(JSON.parse(res.body!).user.nombre);

      assert.ok(
        !/varchar|value too long|insert|postgres|drizzle|failed query/i.test(
          res.body!,
        ),
        res.body,
      );
    });

    it("should not leave orphan users: nombre stays free after a failed register", async () => {
      // Step 1: Fail on validation
      const resBad = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({ username1: newUser.nombre, password1: "abc" }),
        resBad,
      );
      assert.strictEqual(resBad.statusCode, 400);

      // Step 2: Same nombre with valid data must succeed (no orphan row)
      const resGood = makeMockResponse();
      await UserEngine.register(
        makeMockRequest({
          username1: newUser.nombre,
          password1: newUser.password,
        }),
        resGood,
      );
      await cleanupUser(newUser.nombre);
      assert.strictEqual(
        resGood.statusCode,
        201,
        `status=${resGood.statusCode} body=${resGood.body}`,
      );
    });
  });
});

// import assert from "node:assert";
// import { LoggerSingleton } from "#singleton";
// import { TokenService, AuthEngine } from "#src";
// import {
//   TEST_EMAIL,
//   newUser,
//   makeMockRequest,
//   makeMockResponse,
//   cleanupUser,
//   USER_ID,
//   attachAccessToken,
// } from "#lib";
//
// await cleanupUser(TEST_EMAIL);
// LoggerSingleton.logInfo({ message: "STARTING" });
// const req1 = makeMockRequest(newUser);
// const res1 = makeMockResponse("📥 REGISTRO: ");
// await AuthEngine.register(req1, res1);
// assert.ok(res1.writableEnded);
// LoggerSingleton.logSuccess({ message: "\n Registro simulado completado" });
//
// LoggerSingleton.logInfo({ message: "Test de login..." });
// const req2 = makeMockRequest({ email: TEST_EMAIL, password: newUser.password });
// const res2 = makeMockResponse("📥 LOGIN: ");
// await AuthEngine.login(req2, res2);
// assert.ok(res2.writableEnded);
// LoggerSingleton.loginSuccess({
//   message: "\n El usuario se loggeó exitosamente",
//   variables: { TEST_EMAIL },
// });
//
// // ✅ Generate token and attach it using helper
// const token = TokenService.sign({ id: USER_ID, email: TEST_EMAIL });
// const req3 = makeMockRequest({});
// attachAccessToken(req3, token);
//
// const res3 = makeMockResponse("📥 LOGOUT: ");
// await AuthEngine.logout(req3, res3);
// assert.ok(res3.writableEnded);
// LoggerSingleton.logSuccess({ message: " Logout ejecutado correctamente" });
//
// await cleanupUser(TEST_EMAIL);
// LoggerSingleton.logInfo({ message: "🧹 Limpieza final completada" });

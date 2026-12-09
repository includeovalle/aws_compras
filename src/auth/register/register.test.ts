// import assert from "node:assert";
// import { AuthEngine } from "#src";
// import { newUser, makeMockRequest, makeMockResponse, cleanupUser } from "#lib";
// import { LoggerSingleton } from "#singleton";
//
// LoggerSingleton.log({ message: "🧪 Test: registro (maestro)" });
//
// const req = makeMockRequest(newUser, "/");
// const res = makeMockResponse("📥 REGISTRO: ");
// await AuthEngine.register(req, res);
// assert.ok(res.writableEnded);
//
// LoggerSingleton.log({
//   message: `✅ Maestro registrado con éxito: ${newUser.email}`,
// });
//
// await cleanupUser(newUser.email);
// LoggerSingleton.log({ message: "🧹 Limpieza test: registro (maestro)" });

// import { describe, it, before, after } from "node:test";
// import assert from "node:assert";
// import { UserEngine } from "#src";
// import {
//   TEST_EMAIL,
//   newUser,
//   makeMockRequest,
//   makeMockResponse,
//   cleanupUser,
// } from "#lib";
// import { LoggerSingleton, LoginAttemptLimiter } from "#singleton";
//
// describe("Auth: Login Attempt Limiter", async () => {
//   const MOCK_PASSWORD = newUser.password;
//
//   // Setup: Clean environment before running tests
//   before(async () => {
//     LoggerSingleton.test({ message: "STARTING📥 - Cleaning environment" });
//     await cleanupUser(TEST_EMAIL);
//
//     // Register the user once for all tests in this suite
//     const req = makeMockRequest(newUser);
//     const res = makeMockResponse();
//
//     await UserEngine.register(req, res);
//   });
//
//   // Cleanup: Clean environment after tests
//   after(async () => {
//     await cleanupUser(TEST_EMAIL);
//     LoggerSingleton.test({ message: "🧹 Cleanup complete" });
//   });
//
//   it("should allow a successful login with correct credentials", async () => {
//     const req0 = makeMockRequest({});
//     const res0 = makeMockResponse();
//     await UserEngine.logout(req0, res0);
//
//     const req = makeMockRequest({ nombre: TEST_EMAIL, password: MOCK_PASSWORD });
//     req.url = "/";
//     req.method = "POST";
//
//     const res = makeMockResponse();
//
//     await UserEngine.login(req, res);
//
//     assert.strictEqual(
//       res.statusCode,
//       200,
//       "Should return 200 for valid login",
//     );
//     assert.ok(res.writableEnded);
//   });
//
//   it("should block the user after 5 failed attempts", async () => {
//     LoggerSingleton.test({ message: "🔁 Simulating failed attempts..." });
//
//     const req0 = makeMockRequest({});
//     const res0 = makeMockResponse();
//     await UserEngine.logout(req0, res0);
//
//     // 1. Perform 5 failed attempts
//     for (let i = 1; i <= 5; i++) {
//       const badReq = makeMockRequest({
//         nombre: TEST_EMAIL,
//         password: "wrong-password",
//       });
//       badReq.url = "/";
//       badReq.method = "POST";
//
//       const badRes = makeMockResponse();
//
//       await UserEngine.login(badReq, badRes);
//
//       // We accept 401 (Unauthorized) or 404 (if user logic differs),
//       // but based on your login.ts, it should be 401.
//       assert.strictEqual(
//         badRes.statusCode,
//         401,
//         `Attempt ${i} should return 401`,
//       );
//       assert.ok(badRes.writableEnded);
//     }
//
//     // 2. The 6th attempt should be blocked (429)
//     LoggerSingleton.logInfo({
//       message: "🛑 Verifying block on 6th attempt...",
//     });
//
//     const blockedReq = makeMockRequest({
//       nombre: TEST_EMAIL,
//       password: "any-password",
//     });
//     blockedReq.method = "POST";
//     blockedReq.url = "/";
//     const blockedRes = makeMockResponse();
//
//     await UserEngine.login(blockedReq, blockedRes);
//
//     assert.strictEqual(
//       blockedRes.statusCode,
//       429,
//       "Should return 429 Too Many Requests",
//     );
//
//     const body = JSON.parse(blockedRes.body!);
//     assert.match(body.message, /Demasiados intentos/);
//   });
//
//   it("should reset the limiter after a successful login (if not already blocked)", async () => {
//     // Note: This test assumes you've cleared the block or use a different nombre
//     const req0 = makeMockRequest({});
//     const res0 = makeMockResponse();
//     await UserEngine.logout(req0, res0);
//
//     const FRESH_EMAIL = "fresh@test.com";
//     await cleanupUser(FRESH_EMAIL);
//
//     // Register & Fail once
//     const regReq = makeMockRequest({ ...newUser, nombre: FRESH_EMAIL });
//     regReq.url = "/";
//     regReq.method = "POST";
//
//     await UserEngine.register(regReq, makeMockResponse());
//
//     const req2 = makeMockRequest({});
//     const res2 = makeMockResponse();
//     await UserEngine.logout(req2, res2);
//
//     const req3 = makeMockRequest({ nombre: FRESH_EMAIL, password: "wrong" });
//     req3.method = "POST";
//     req3.url = "/";
//     const res3 = makeMockResponse();
//
//     await UserEngine.login(req3, res3);
//
//     const attempts = LoginAttemptLimiter.debug?.(FRESH_EMAIL);
//     console.log({ attempts });
//     const req4 = makeMockRequest({
//       nombre: FRESH_EMAIL,
//       password: MOCK_PASSWORD,
//     });
//     req4.method = "POST";
//     req4.url = "/";
//     const res4 = makeMockResponse();
//
//     // Successful login should reset
//     await UserEngine.login(req4, res4);
//     console.log({ attempts });
//     await cleanupUser(FRESH_EMAIL);
//   });
// });

import assert from "node:assert/strict";
import test from "node:test";
import { deriveExclusiveSessionId } from "./session-id";

const requestId = "2c62f467-d504-48ba-81a2-e2ee95ed2679";

test("a replay for the same user and page derives the same exclusive lease", async () => {
  const first = await deriveExclusiveSessionId("student-a", requestId);
  const replay = await deriveExclusiveSessionId("student-a", requestId);
  assert.equal(first, replay);
  assert.match(first, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test("the same public request id cannot collide across different identities", async () => {
  const firstUser = await deriveExclusiveSessionId("student-a", requestId);
  const secondUser = await deriveExclusiveSessionId("student-b", requestId);
  assert.notEqual(firstUser, secondUser);
});

test("a new page request produces a new lease for the same identity", async () => {
  const firstPage = await deriveExclusiveSessionId("student-a", requestId);
  const nextPage = await deriveExclusiveSessionId("student-a", "18c9f752-31d0-4a9c-aa60-b2af7a3f0c01");
  assert.notEqual(firstPage, nextPage);
});

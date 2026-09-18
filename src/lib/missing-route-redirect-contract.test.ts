import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const notFound = readFileSync(new URL("../app/not-found.tsx", import.meta.url), "utf8");

test("missing Onthi routes redirect to Bimat with dedicated attribution", () => {
  assert.match(notFound, /https:\/\/bimat\.thayvinhtoan\.vn\//);
  assert.match(notFound, /utm_source=onthi\.thayvinhtoan\.vn/);
  assert.match(notFound, /utm_medium=404_redirect/);
  assert.match(notFound, /utm_campaign=missing_page/);
  assert.match(notFound, /utm_content=elearning_not_found/);
  assert.match(notFound, /redirect\(BIMAT_MISSING_PAGE_URL\)/);
  assert.doesNotMatch(notFound, /thaythayvinhtoan/);
});

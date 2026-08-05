import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const portalRoot = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const loginCompatibility = readFileSync(new URL("../app/login/page.tsx", import.meta.url), "utf8");
const courses = readFileSync(new URL("../app/courses/page.tsx", import.meta.url), "utf8");
const learn = readFileSync(new URL("../app/learn/[courseId]/page.tsx", import.meta.url), "utf8");
const passwordRoute = readFileSync(new URL("../app/auth/password/route.ts", import.meta.url), "utf8");
const registerRoute = readFileSync(new URL("../app/auth/register/route.ts", import.meta.url), "utf8");
const googleRoute = readFileSync(new URL("../app/auth/google/route.ts", import.meta.url), "utf8");

test("onthi root has no competing introduction or login experience", () => {
  assert.match(portalRoot, /user \? defaultLearningUrl\(\) : publicAccountUrl/);
  assert.doesNotMatch(portalRoot, /<main|membership-site|Math Coaching/);
  assert.match(loginCompatibility, /publicAccountUrl/);
  assert.doesNotMatch(loginCompatibility, /LoginForm|<main/);
});

test("catalog compatibility and protected lessons enter the player-first login contract", () => {
  assert.match(courses, /learningLoginUrl\(learningPath\(\)\)/);
  assert.match(courses, /redirect\(defaultLearningUrl\(\)\)/);
  assert.doesNotMatch(courses, /CourseCard|<main|course-grid/);
  assert.match(learn, /learningLoginUrl\(learningPath\(courseId, requestedLesson\)\)/);
  assert.match(learn, /getDashboard\(user\)/);
  assert.match(learn, /LearningPlayer/);
});

test("public credential mutations are explicit POST handlers with the shared request contract", () => {
  for (const route of [passwordRoute, registerRoute, googleRoute]) {
    assert.match(route, /export async function POST/);
    assert.match(route, /validatePublicAuthRequest/);
    assert.doesNotMatch(route, /export async function GET/);
  }
  assert.match(passwordRoute, /signInWithPassword/);
  assert.match(registerRoute, /auth\.signUp/);
  assert.match(googleRoute, /signInWithOAuth/);
});

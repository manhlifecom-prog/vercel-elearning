import assert from "node:assert/strict";
import test from "node:test";
import { membershipPath } from "./app-origin";
import {
  canonicalCourseSalesUrl,
  defaultLearningUrl,
  learningPath,
  normalizeLearningReturnPath,
  postLoginUrl,
} from "./learning-routing";

test("default login goes straight to the Bí mật player", () => {
  assert.equal(learningPath(), "/learn/tvt-free-secret-gifts");
  assert.equal(defaultLearningUrl(), "https://onthi.thayvinhtoan.vn/hoc/learn/tvt-free-secret-gifts");
  assert.equal(postLoginUrl(), defaultLearningUrl());
});

test("intentional learning links preserve an exact safe course and lesson", () => {
  assert.equal(membershipPath(learningPath("course_grade_1")), "/hoc/learn/course_grade_1");
  assert.equal(
    normalizeLearningReturnPath("/learn/tvt-free-secret-gifts?lesson=tvt-free-secret-gifts-lesson-03"),
    "/learn/tvt-free-secret-gifts?lesson=tvt-free-secret-gifts-lesson-03",
  );
  assert.equal(
    normalizeLearningReturnPath("https://onthi.thayvinhtoan.vn/hoc/learn/tvt-paid-course?lesson=lesson-4"),
    "/learn/tvt-paid-course?lesson=lesson-4",
  );
});

test("return intent rejects external, protocol-relative, traversal, auth and malformed targets", () => {
  for (const unsafe of [
    "https://attacker.example/hoc/learn/tvt-free-secret-gifts",
    "//attacker.example/hoc/learn/tvt-free-secret-gifts",
    "/hoc/learn/../auth/callback",
    "/hoc/auth/callback",
    "/hoc/admin",
    "/hoc/learn/%2e%2e%2fauth",
    "\\\\attacker.example\\hoc\\learn\\course",
  ]) {
    assert.equal(normalizeLearningReturnPath(unsafe), "", unsafe);
    assert.equal(postLoginUrl(unsafe), defaultLearningUrl(), unsafe);
  }
});

test("sales accompaniment accepts only canonical Math Coaching destinations", () => {
  assert.equal(canonicalCourseSalesUrl("https://thayvinhtoan.vn/mathcoaching"), "https://thayvinhtoan.vn/mathcoaching");
  assert.equal(canonicalCourseSalesUrl("https://attacker.example/mathcoaching"), "");
  assert.equal(canonicalCourseSalesUrl("https://thayvinhtoan.vn/other-product"), "");
});

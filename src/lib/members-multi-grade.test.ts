import assert from "node:assert/strict";
import test from "node:test";
import { courseGradesForSelections, selectedGradesFromCourses } from "./grade-entitlements";

test("selected grades grant themselves and the following grades without duplicates", () => {
  assert.deepEqual(courseGradesForSelections([4, 6]), [4, 5, 6, 7]);
  assert.deepEqual(courseGradesForSelections([4, 5]), [4, 5, 6]);
});

test("grade twelve never grants a nonexistent grade thirteen", () => {
  assert.deepEqual(courseGradesForSelections([12]), [12]);
});

test("stored grade courses recover the smallest non-overlapping grade selections", () => {
  assert.deepEqual(selectedGradesFromCourses(["course_grade_4", "course_grade_5", "course_grade_6", "course_grade_7"]), [4, 6]);
});

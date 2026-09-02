const GRADE_COURSE_ID = /^course_grade_(1[0-2]|[1-9])(?:_|$)/i;

export function courseGradesForSelections(selectedGrades: number[]) {
  return Array.from(new Set(selectedGrades.flatMap((grade) => [grade, grade + 1]).filter((grade) => grade >= 1 && grade <= 12))).sort((left, right) => left - right);
}

export function selectedGradesFromCourses(courseIds: string[]) {
  const available = new Set(courseIds
    .map((courseId) => courseId.match(GRADE_COURSE_ID)?.[1])
    .filter(Boolean)
    .map(Number));
  const selected: number[] = [];
  for (let grade = 1; grade <= 12; grade += 1) {
    if (!available.has(grade)) continue;
    selected.push(grade);
    available.delete(grade);
    available.delete(grade + 1);
  }
  return selected;
}

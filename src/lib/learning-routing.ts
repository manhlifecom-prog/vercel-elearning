import { membershipUrl, TVT_MEMBERSHIP_BASE_PATH, TVT_MEMBERSHIP_ORIGIN } from "./app-origin";

export const TVT_DEFAULT_LEARNING_COURSE_ID = "tvt-free-secret-gifts";

const SAFE_ID = /^[a-z0-9][a-z0-9_-]{0,119}$/i;

export function learningPath(courseId = TVT_DEFAULT_LEARNING_COURSE_ID, lessonId = "") {
  const safeCourseId = SAFE_ID.test(courseId) ? courseId : TVT_DEFAULT_LEARNING_COURSE_ID;
  const path = `/learn/${encodeURIComponent(safeCourseId)}`;
  if (!lessonId || !SAFE_ID.test(lessonId)) return path;
  return `${path}?lesson=${encodeURIComponent(lessonId)}`;
}

export function defaultLearningUrl() {
  return membershipUrl(learningPath());
}

/**
 * Accept only an onthi player route. The returned value is app-relative so it
 * can be safely passed to membershipUrl without creating an open redirect.
 */
export function normalizeLearningReturnPath(value: unknown) {
  const input = String(value || "").trim();
  if (!input || input.length > 512) return "";

  let url: URL;
  try {
    url = new URL(input, `${TVT_MEMBERSHIP_ORIGIN}${TVT_MEMBERSHIP_BASE_PATH}/`);
  } catch {
    return "";
  }
  if (url.origin !== TVT_MEMBERSHIP_ORIGIN) return "";

  const prefix = `${TVT_MEMBERSHIP_BASE_PATH}/learn/`;
  const pathname = url.pathname.startsWith(prefix)
    ? url.pathname
    : input.startsWith("/learn/")
      ? `${TVT_MEMBERSHIP_BASE_PATH}${url.pathname}`
      : "";
  if (!pathname.startsWith(prefix)) return "";

  const courseId = decodeURIComponent(pathname.slice(prefix.length));
  if (!SAFE_ID.test(courseId)) return "";
  const lessonId = String(url.searchParams.get("lesson") || "");
  return learningPath(courseId, SAFE_ID.test(lessonId) ? lessonId : "");
}

export function postLoginUrl(returnTo?: unknown) {
  const safePath = normalizeLearningReturnPath(returnTo) || learningPath();
  return membershipUrl(safePath);
}

export function learningLoginUrl(returnTo: string) {
  const safePath = normalizeLearningReturnPath(returnTo) || learningPath();
  const url = new URL(membershipUrl("/auth/require"));
  url.searchParams.set("return_to", safePath);
  return url.toString();
}

export function canonicalCourseSalesUrl(value: unknown) {
  const input = String(value || "").trim();
  if (!input) return "";
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || !["thayvinhtoan.vn", "www.thayvinhtoan.vn"].includes(url.hostname)) return "";
    if (!url.pathname.startsWith("/mathcoaching")) return "";
    return url.toString();
  } catch {
    return "";
  }
}

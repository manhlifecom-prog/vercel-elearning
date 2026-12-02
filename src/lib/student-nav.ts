export const STUDENT_NAV_STORAGE_KEY = "tv-hoc-student-nav";

// Runs before first paint (inline in the server HTML) so the stored rail
// choice never causes a layout shift. Pages that prefer the rail (the AI chat)
// start collapsed unless the learner explicitly expanded it before.
export function studentNavBootScript(preferRail: boolean) {
  return `try{var v=localStorage.getItem(${JSON.stringify(STUDENT_NAV_STORAGE_KEY)});document.documentElement.dataset.studentNav=v==="rail"||v==="full"?v:${JSON.stringify(preferRail ? "rail" : "full")}}catch(e){document.documentElement.dataset.studentNav=${JSON.stringify(preferRail ? "rail" : "full")}}`;
}


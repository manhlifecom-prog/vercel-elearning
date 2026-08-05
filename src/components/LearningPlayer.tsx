"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { BookOpen, CheckCircle2, ChevronLeft, ChevronRight, Clock, Download, ExternalLink, Play, Save, Star, UserRound, X } from "lucide-react";
import { getVideoDownloadUrlAction, saveProgressAction, setLessonFavoriteAction } from "@/app/actions";
import { BrandedVideo, SafeBrandImage } from "@/components/BrandedMedia";
import { SlideLessonPlayer } from "@/components/SlideLessonPlayer";
import { membershipPath } from "@/lib/app-origin";
import type { LessonFavoriteState } from "@/lib/data";
import { canonicalCourseSalesUrl, learningPath } from "@/lib/learning-routing";
import type { AppUser, Course, CourseDetail, Lesson, ProgressSummary, Section } from "@/lib/types";
import { providerLabel } from "@/lib/video";

type Props = {
  course: CourseDetail;
  courses: Course[];
  favorites: LessonFavoriteState;
  initialLessonId?: string;
  user: AppUser;
};

type LessonFilters = {
  week: string;
  kind: string;
  sectionId: string;
};

function findInitial(course: CourseDetail, requestedLessonId = "") {
  const last = requestedLessonId || course.progress?.lastLessonId;
  if (last) {
    for (let sectionIndex = 0; sectionIndex < course.sections.length; sectionIndex += 1) {
      const lessonIndex = course.sections[sectionIndex].lessons?.findIndex((lesson) => lesson.id === last) ?? -1;
      if (lessonIndex >= 0) return { sectionIndex, lessonIndex };
    }
  }
  return { sectionIndex: 0, lessonIndex: 0 };
}

function recalcProgress(sections: Section[]): ProgressSummary {
  let completed = 0;
  let total = 0;
  let latest = "";
  sections.forEach((section) => {
    section.lessons?.forEach((lesson) => {
      total += 1;
      if (lesson.progress?.status === "completed") completed += 1;
      if (lesson.progress?.updatedAt) latest = lesson.id;
    });
  });
  return {
    completedCount: completed,
    lessonCount: total,
    percent: total ? Math.round((completed * 100) / total) : 0,
    lastLessonId: latest,
  };
}

function matchesFilters(lesson: Lesson, section: Section, filters: LessonFilters) {
  if (filters.sectionId && section.id !== filters.sectionId) return false;
  if (filters.week && lesson.label !== filters.week) return false;
  if (filters.kind && lesson.intro !== filters.kind) return false;
  return true;
}

function buildCanonicalSalesUrl(value: unknown, courseId: string, lessonId = "") {
  const canonical = canonicalCourseSalesUrl(value);
  if (!canonical) return "";
  const url = new URL(canonical);
  url.searchParams.set("utm_source", "onthi_player");
  url.searchParams.set("utm_medium", "learning_workspace");
  url.searchParams.set("utm_campaign", courseId);
  if (lessonId) url.searchParams.set("utm_content", lessonId);
  return url.toString();
}

export function LearningPlayer({ course: initialCourse, courses, favorites, initialLessonId = "", user }: Props) {
  const initial = useMemo(() => findInitial(initialCourse, initialLessonId), [initialCourse, initialLessonId]);
  const [course, setCourse] = useState(initialCourse);
  const [sectionIndex, setSectionIndex] = useState(initial.sectionIndex);
  const [lessonIndex, setLessonIndex] = useState(initial.lessonIndex);
  const [openSections, setOpenSections] = useState(() => initialCourse.sections.map((_, index) => index === initial.sectionIndex));
  const [filters, setFilters] = useState<LessonFilters>({ week: "", kind: "", sectionId: "" });
  const [notice, setNotice] = useState("");
  const [courseLibraryOpen, setCourseLibraryOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [favoriteLessonIds, setFavoriteLessonIds] = useState(() => new Set(favorites.lessonIds));
  const [isPending, startTransition] = useTransition();
  const lastAutosave = useRef(0);

  const section = course.sections[sectionIndex] || course.sections[0];
  const lesson = section?.lessons?.[lessonIndex] || section?.lessons?.[0];
  const lessonPointers = useMemo(() => course.sections.flatMap((item, itemSectionIndex) =>
    (item.lessons || []).map((itemLesson, itemLessonIndex) => ({
      lesson: itemLesson,
      section: item,
      sectionIndex: itemSectionIndex,
      lessonIndex: itemLessonIndex,
    }))), [course.sections]);
  const activePointerIndex = lesson ? lessonPointers.findIndex((item) => item.lesson.id === lesson.id) : -1;
  const previousPointer = activePointerIndex > 0 ? lessonPointers[activePointerIndex - 1] : null;
  const nextPointer = activePointerIndex >= 0 && activePointerIndex < lessonPointers.length - 1
    ? lessonPointers[activePointerIndex + 1]
    : null;
  const salesUrl = buildCanonicalSalesUrl(course.salesUrl, course.id, lesson?.id || "");
  const weeks = useMemo(() => {
    const values = new Set<number>();
    initialCourse.sections.forEach((item) => item.lessons?.forEach((candidate) => {
      const match = candidate.label.match(/Tuần\s+(\d+)/i);
      if (match) values.add(Number(match[1]));
    }));
    return Array.from(values).sort((a, b) => a - b).map((value) => `Tuần ${value}`);
  }, [initialCourse]);

  function changeTrack(sectionId: string) {
    setFilters((current) => ({ ...current, sectionId }));
    if (!sectionId) return;
    const nextSectionIndex = course.sections.findIndex((item) => item.id === sectionId);
    if (nextSectionIndex >= 0) {
      setSectionIndex(nextSectionIndex);
      setOpenSections((current) => current.map((value, index) => (index === nextSectionIndex ? true : value)));
    }
  }

  function patchLesson(nextLesson: Lesson) {
    setCourse((current) => {
      const sections = current.sections.map((item) => ({
        ...item,
        lessons: item.lessons?.map((candidate) => (candidate.id === nextLesson.id ? nextLesson : candidate)) || [],
      }));
      return {
        ...current,
        sections,
        progress: recalcProgress(sections),
      };
    });
  }

  function selectLesson(nextSection: number, nextLesson: number) {
    const target = course.sections[nextSection]?.lessons?.[nextLesson];
    setSectionIndex(nextSection);
    setLessonIndex(nextLesson);
    if (target) {
      window.history.replaceState(window.history.state, "", `/hoc${learningPath(course.id, target.id)}`);
    }
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "instant" }));
  }

  function markComplete() {
    if (!lesson) return;
    setNotice("Đang xác nhận hoàn thành trên hệ thống...");
    startTransition(async () => {
      try {
        const saved = await saveProgressAction({ courseId: course.id, lessonId: lesson.id, status: "completed" });
        patchLesson({ ...lesson, progress: saved });
        setNotice("Đã lưu hoàn thành trên tài khoản của bạn.");
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Không lưu được tiến độ.");
      }
    });
  }

  function toggleFavorite() {
    if (!lesson || !favorites.available) return;
    const favorite = !favoriteLessonIds.has(lesson.id);
    setNotice("Đang lưu mục yêu thích...");
    startTransition(async () => {
      try {
        const result = await setLessonFavoriteAction({ courseId: course.id, lessonId: lesson.id, favorite });
        if (!result.available) {
          setNotice("Mục yêu thích chưa được cấu hình trên hệ thống.");
          return;
        }
        setFavoriteLessonIds((current) => {
          const next = new Set(current);
          if (result.favorite) next.add(lesson.id);
          else next.delete(lesson.id);
          return next;
        });
        setNotice(result.favorite ? "Đã thêm vào mục yêu thích." : "Đã bỏ khỏi mục yêu thích.");
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Không lưu được mục yêu thích.");
      }
    });
  }

  function saveInProgress(seconds = 0, silent = false) {
    if (!lesson) return;
    if (!silent) setNotice("Đang lưu tiến độ...");
    startTransition(async () => {
      try {
        const saved = await saveProgressAction({
          courseId: course.id,
          lessonId: lesson.id,
          status: "in_progress",
          watchSeconds: seconds,
        });
        patchLesson({ ...lesson, progress: saved });
        if (!silent) setNotice("Đã lưu tiến độ.");
      } catch (error) {
        if (!silent) setNotice(error instanceof Error ? error.message : "Không lưu được tiến độ.");
      }
    });
  }

  function onVideoTime(currentTime: number) {
    const now = Date.now();
    if (currentTime < 10 || now - lastAutosave.current < 60000) return;
    lastAutosave.current = now;
    saveInProgress(Math.floor(currentTime), true);
  }

  function downloadOriginal() {
    if (!lesson?.videoAssetId) return;
    setNotice("Đang tạo link tải xuống...");
    startTransition(async () => {
      try {
        const result = await getVideoDownloadUrlAction(lesson.videoAssetId || "");
        window.open(result.url, "_blank", "noopener,noreferrer");
        setNotice("Đã mở link tải xuống.");
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Không tạo được link tải xuống.");
      }
    });
  }

  if (!lesson) {
    return (
      <main className="page">
        <div className="empty-state">Khóa học này chưa có bài học.</div>
      </main>
    );
  }

  return (
    <main className="learning-layout">
      <section className="learning-workspace-toolbar" aria-label="Công cụ học tập">
        <button className="workspace-tool primary" type="button" onClick={() => setCourseLibraryOpen(true)}>
          <BookOpen size={18} />
          <span><strong>Kho khóa học</strong><small>{courses.length} khóa đang có quyền</small></span>
        </button>
        <div className="workspace-progress" aria-label={`${course.progress?.percent || 0}% hoàn thành khóa học`}>
          <span><strong>{course.progress?.percent || 0}%</strong><small>Tiến độ khóa này</small></span>
          <span className="workspace-progress-track"><i style={{ width: `${course.progress?.percent || 0}%` }} /></span>
        </div>
        <button className="workspace-tool" type="button" onClick={() => setAccountOpen(true)}>
          <span className="workspace-avatar" aria-hidden="true">{initials(user.name || user.email)}</span>
          <span><strong>Tài khoản</strong><small>{user.name || user.email}</small></span>
          <UserRound size={17} />
        </button>
      </section>
      <section className="video-card">
        {lesson.contentMode === "slides" && lesson.slides?.length ? (
          <SlideLessonPlayer lessonTitle={lesson.title} slides={lesson.slides} />
        ) : (
          <VideoFrame lesson={lesson} watermark={user.email} onTime={onVideoTime} onEnded={markComplete} />
        )}
        <HorizontalLessonStrip
          activeLessonId={lesson.id}
          pointers={lessonPointers}
          onLesson={selectLesson}
        />
        <MobilePlaylist
          sections={course.sections}
          currentSection={sectionIndex}
          currentLesson={lessonIndex}
          filters={filters}
          weeks={weeks}
          onFilters={setFilters}
          onTrack={changeTrack}
          onSection={setSectionIndex}
          onLesson={selectLesson}
        />
        <div className="video-content">
          <div className="lesson-label">
            Bài {lesson.label || lessonIndex + 1} - {section.title}
          </div>
          <h1>{lesson.title}</h1>
          <div className="sub-info">
            <span>
              <Clock size={15} /> Thời lượng: <b>{lesson.duration || "Đang cập nhật"}</b>
            </span>
            <span>
              Trạng thái: <b>{lesson.progress?.status === "completed" ? "Đã hoàn thành" : "Đang học"}</b>
            </span>
            <span>{providerLabel(lesson.provider)}</span>
          </div>
          <p className="video-description">{lesson.intro || "Nội dung bài học đang được cập nhật."}</p>
          {notice ? <div className={notice.includes("Không") ? "message error" : "message"}>{notice}</div> : null}
          <div className="lesson-actions">
            <button className="btn secondary" type="button" onClick={() => previousPointer && selectLesson(previousPointer.sectionIndex, previousPointer.lessonIndex)} disabled={!previousPointer}>
              <ChevronLeft size={16} />
              Bài trước
            </button>
            <button className="btn secondary" type="button" onClick={() => nextPointer && selectLesson(nextPointer.sectionIndex, nextPointer.lessonIndex)} disabled={!nextPointer}>
              Bài tiếp
              <ChevronRight size={16} />
            </button>
            <button className="btn green" type="button" onClick={markComplete} disabled={isPending}>
              <CheckCircle2 size={16} />
              Đánh dấu hoàn thành
            </button>
            {favorites.available ? (
              <button className={`btn secondary ${favoriteLessonIds.has(lesson.id) ? "is-favorite" : ""}`} type="button" onClick={toggleFavorite} disabled={isPending} aria-pressed={favoriteLessonIds.has(lesson.id)}>
                <Star size={16} fill={favoriteLessonIds.has(lesson.id) ? "currentColor" : "none"} />
                {favoriteLessonIds.has(lesson.id) ? "Đã yêu thích" : "Yêu thích"}
              </button>
            ) : null}
            <button className="btn secondary" type="button" onClick={() => saveInProgress(0, false)} disabled={isPending}>
              <Save size={16} />
              Lưu đang học
            </button>
            {lesson.registerUrl ? (
              <Link className="btn secondary" href={lesson.registerUrl} target="_blank" rel="noopener">
                Tài liệu
              </Link>
            ) : null}
            {lesson.videoAssetId && lesson.downloadEnabled ? (
              <button className="btn secondary" type="button" onClick={downloadOriginal} disabled={isPending}>
                <Download size={16} />
                Tải video
              </button>
            ) : null}
          </div>
          {course.accessModel === "free_membership" && salesUrl ? (
            <section className="free-course-next-step" aria-label="Tìm hiểu Math Coaching">
              <div>
                <strong>Phụ huynh muốn con có lộ trình kèm cặp riêng?</strong>
                <p>Math Coaching là chương trình độc lập. Xem thông tin khi gia đình thấy phù hợp; tài khoản quà tặng Free vẫn giữ nguyên.</p>
              </div>
              <Link className="btn green" href={salesUrl}>Đăng ký khóa học chuyên sâu</Link>
            </section>
          ) : null}
        </div>
      </section>
      <aside className="sidebar">
        <div className="playlist-card">
          <div className="playlist-top">
            <div>
              <div className="playlist-title">Danh mục bài học</div>
              <div className="playlist-subtitle">{course.title}</div>
            </div>
            <div className="playlist-total">
              <div>
                {course.progress?.completedCount || 0}/{course.progress?.lessonCount || 0}
              </div>
              <div>{course.progress?.percent || 0}%</div>
            </div>
          </div>
          <div className="desktop-section-list">
            <LearningFilters filters={filters} weeks={weeks} sections={course.sections} onFilters={setFilters} onTrack={changeTrack} />
            {course.sections.map((item, itemIndex) => {
              if (filters.sectionId && filters.sectionId !== item.id) return null;
              const open = openSections[itemIndex] !== false;
              const filteredCount = item.lessons?.filter((candidate) => matchesFilters(candidate, item, filters)).length || 0;
              return (
                <div className={`desktop-section-group ${itemIndex === sectionIndex ? "active" : ""}`} key={item.id}>
                  <button
                    className="desktop-section-btn"
                    type="button"
                    onClick={() =>
                      setOpenSections((current) => current.map((value, index) => (index === itemIndex ? !value : value)))
                    }
                  >
                    <span>
                      <span className="desktop-section-title">{item.title}</span>
                      <span className="desktop-section-meta">
                        {filteredCount} bài phù hợp
                      </span>
                    </span>
                    <span className="collapse-icon">{open ? "-" : "+"}</span>
                  </button>
                  {open ? (
                    <LessonList
                      section={item}
                      sectionIndex={itemIndex}
                      currentSection={sectionIndex}
                      currentLesson={lessonIndex}
                      filters={filters}
                      onLesson={selectLesson}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </aside>
      {courseLibraryOpen ? (
        <CourseLibraryDialog
          activeCourseId={course.id}
          courses={courses}
          onClose={() => setCourseLibraryOpen(false)}
        />
      ) : null}
      {accountOpen ? (
        <AccountDialog
          course={course}
          user={user}
          onClose={() => setAccountOpen(false)}
        />
      ) : null}
    </main>
  );
}

function initials(value: string) {
  const words = value.trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? `${words[0][0]}${words.at(-1)?.[0] || ""}` : words[0]?.slice(0, 2) || "TV").toUpperCase();
}

function useModalA11y(onClose: () => void) {
  const dialogRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable.at(-1) || first;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = originalOverflow;
      previous?.focus();
    };
  }, [onClose]);
  return { dialogRef, closeRef };
}

function CourseLibraryDialog({ activeCourseId, courses, onClose }: { activeCourseId: string; courses: Course[]; onClose: () => void }) {
  const { dialogRef, closeRef } = useModalA11y(onClose);
  return (
    <div className="learning-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="learning-modal course-library-dialog" role="dialog" aria-modal="true" aria-labelledby="course-library-title" ref={dialogRef}>
        <header>
          <div><span>Không rời khu học</span><h2 id="course-library-title">Kho khóa học của bạn</h2><p>Chỉ hiển thị các khóa tài khoản hiện có quyền truy cập.</p></div>
          <button className="modal-close" type="button" onClick={onClose} ref={closeRef} aria-label="Đóng kho khóa học"><X size={20} /></button>
        </header>
        <div className="course-library-grid">
          {courses.map((item) => {
            const percent = item.progress?.percent || 0;
            return (
              <article className={`course-library-card ${item.id === activeCourseId ? "active" : ""}`} key={item.id}>
                <div className="course-library-cover">
                  {item.coverUrl ? <SafeBrandImage src={item.coverUrl} alt="" /> : <span>TV</span>}
                </div>
                <div className="course-library-body">
                  <span className="course-library-status">{item.id === activeCourseId ? "Đang học" : "Đã có quyền"}</span>
                  <h3>{item.title}</h3>
                  <p>{item.subtitle || item.description || "Khóa học của Thầy Vinh Toán."}</p>
                  <div className="course-library-progress"><i style={{ width: `${percent}%` }} /></div>
                  <small>{percent}% hoàn thành · {item.lessonCount || item.progress?.lessonCount || 0} bài</small>
                  <a className="btn green" href={membershipPath(learningPath(item.id))} aria-current={item.id === activeCourseId ? "page" : undefined}>
                    {item.id === activeCourseId ? "Tiếp tục khóa này" : "Chuyển sang khóa này"}
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function AccountDialog({ course, user, onClose }: { course: CourseDetail; user: AppUser; onClose: () => void }) {
  const { dialogRef, closeRef } = useModalA11y(onClose);
  return (
    <div className="learning-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="learning-modal account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-dialog-title" ref={dialogRef}>
        <header>
          <div><span>Hồ sơ học tập</span><h2 id="account-dialog-title">Tài khoản của bạn</h2></div>
          <button className="modal-close" type="button" onClick={onClose} ref={closeRef} aria-label="Đóng hồ sơ"><X size={20} /></button>
        </header>
        <div className="account-profile-card">
          <span className="account-avatar" aria-hidden="true">{initials(user.name || user.email)}</span>
          <div><strong>{user.name || "Học viên Thầy Vinh"}</strong><span>{user.email}</span><small>Danh tính đã xác thực · quyền học kiểm tra ở máy chủ</small></div>
        </div>
        <div className="account-progress-card">
          <div><span>Khóa đang học</span><strong>{course.title}</strong></div>
          <div><span>Đã hoàn thành</span><strong>{course.progress?.completedCount || 0}/{course.progress?.lessonCount || 0} bài</strong></div>
          <div><span>Tiến độ</span><strong>{course.progress?.percent || 0}%</strong></div>
        </div>
        <p className="account-capability-note">Ảnh đại diện tùy chỉnh và thông báo đa thiết bị chỉ xuất hiện sau khi hệ thống hồ sơ tương ứng được cấu hình và xác minh; tài khoản hiện tại không dùng dữ liệu tạm trên máy.</p>
      </section>
    </div>
  );
}

function HorizontalLessonStrip({ activeLessonId, pointers, onLesson }: {
  activeLessonId: string;
  pointers: Array<{ lesson: Lesson; section: Section; sectionIndex: number; lessonIndex: number }>;
  onLesson: (sectionIndex: number, lessonIndex: number) => void;
}) {
  const activeRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [activeLessonId]);
  return (
    <nav className="horizontal-lesson-strip" aria-label="Chuyển nhanh bài học">
      {pointers.map((pointer, index) => {
        const active = pointer.lesson.id === activeLessonId;
        const completed = pointer.lesson.progress?.status === "completed";
        return (
          <button
            className={`${active ? "active" : ""} ${completed ? "completed" : ""}`}
            type="button"
            key={pointer.lesson.id}
            onClick={() => onLesson(pointer.sectionIndex, pointer.lessonIndex)}
            ref={active ? activeRef : undefined}
            aria-current={active ? "step" : undefined}
          >
            <span>{completed ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{pointer.lesson.title}</strong>
            <small>{pointer.section.title}</small>
          </button>
        );
      })}
    </nav>
  );
}

function VideoFrame({
  lesson,
  watermark,
  onTime,
  onEnded,
}: {
  lesson: Lesson;
  watermark: string;
  onTime: (seconds: number) => void;
  onEnded: () => void;
}) {
  const provider = lesson.provider;
  if (provider.type === "video") {
    return (
      <BrandedVideo
        src={provider.embed || lesson.src}
        poster={lesson.thumb}
        title={lesson.title}
        onTime={onTime}
        onEnded={onEnded}
      />
    );
  }
  if (provider.type === "iframe") {
    return (
      <div className="video-box protected-video" onContextMenu={(event) => event.preventDefault()}>
        <iframe
          src={provider.embed}
          title={lesson.title}
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
          sandbox="allow-scripts allow-same-origin allow-presentation"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
        {provider.provider === "youtube" ? (
          <>
            <div className="youtube-link-shield youtube-link-shield-top" aria-hidden="true" />
            <div className="youtube-link-shield youtube-link-shield-bottom" aria-hidden="true" />
            <div className="video-watermark" aria-hidden="true">
              <span>TV</span>
              {watermark}
            </div>
          </>
        ) : null}
      </div>
    );
  }
  return (
    <div className="video-box">
      <div className="video-fallback">
        <div>
          <h3>{provider.provider === "external" ? "Nội dung được mở ở tab mới" : "Link này không nhúng trực tiếp được"}</h3>
          <p>{provider.provider === "external" ? "Nhấn nút bên dưới để mở danh sách bài giảng gốc." : "Một số link GHL dạng trang cần mở trong tab mới."}</p>
          <Link className="btn" href={lesson.src || "#"} target="_blank" rel="noopener">
            <ExternalLink size={16} />
            {provider.provider === "external" ? "Mở danh sách bài giảng" : "Mở video"}
          </Link>
        </div>
      </div>
    </div>
  );
}

function MobilePlaylist({
  sections,
  currentSection,
  currentLesson,
  filters,
  weeks,
  onFilters,
  onTrack,
  onSection,
  onLesson,
}: {
  sections: Section[];
  currentSection: number;
  currentLesson: number;
  filters: LessonFilters;
  weeks: string[];
  onFilters: (filters: LessonFilters) => void;
  onTrack: (sectionId: string) => void;
  onSection: (sectionIndex: number) => void;
  onLesson: (sectionIndex: number, lessonIndex: number) => void;
}) {
  return (
    <div className="mobile-learning-nav">
      <div className="mobile-nav-title">Danh mục bài học</div>
      <LearningFilters filters={filters} weeks={weeks} sections={sections} onFilters={onFilters} onTrack={onTrack} />
      <div className="section-tabs">
        {sections.map((section, index) => (!filters.sectionId || filters.sectionId === section.id) ? (
          <button className={`section-pill ${index === currentSection ? "active" : ""}`} key={section.id} onClick={() => onSection(index)}>
            <span className="section-pill-title">{section.title}</span>
            <span className="section-pill-meta">{section.lessons?.filter((candidate) => matchesFilters(candidate, section, filters)).length || 0} bài</span>
          </button>
        ) : null)}
      </div>
      <div className="mobile-playlist">
        <LessonList
          section={sections[currentSection]}
          sectionIndex={currentSection}
          currentSection={currentSection}
          currentLesson={currentLesson}
          filters={filters}
          onLesson={onLesson}
        />
      </div>
    </div>
  );
}

function LessonList({
  section,
  sectionIndex,
  currentSection,
  currentLesson,
  filters,
  onLesson,
}: {
  section: Section;
  sectionIndex: number;
  currentSection: number;
  currentLesson: number;
  filters: LessonFilters;
  onLesson: (sectionIndex: number, lessonIndex: number) => void;
}) {
  if (!section?.lessons?.length) return <div className="empty-state small">Chưa có video</div>;
  return (
    <div className="lesson-list">
      {section.lessons.map((lesson, lessonIndex) => ({ lesson, lessonIndex }))
        .filter(({ lesson }) => matchesFilters(lesson, section, filters))
        .slice(0, 160)
        .map(({ lesson, lessonIndex }) => {
        const active = sectionIndex === currentSection && lessonIndex === currentLesson;
        const completed = lesson.progress?.status === "completed";
        return (
          <button
            className={`lesson-item ${active ? "active" : ""} ${completed ? "completed" : ""}`}
            type="button"
            key={lesson.id}
            onClick={() => onLesson(sectionIndex, lessonIndex)}
          >
            <span className="thumb">
              {lesson.thumb ? <SafeBrandImage src={lesson.thumb} alt="" /> : providerLabel(lesson.provider)}
              <span className="thumb-play">
                <Play size={14} fill="currentColor" />
              </span>
            </span>
            <span>
              <span className="lesson-name">{lesson.title}</span>
              <span className="lesson-badges">
                <span className="tag blue">{lesson.duration || "Đang cập nhật"}</span>
                <span className="tag purple">{lesson.label}</span>
                <span className="tag cyan">{lesson.intro}</span>
                {lesson.isImportant ? <span className="tag orange">Quan trọng</span> : null}
                {completed ? <span className="tag green">Hoàn thành</span> : <span className="tag">Đang học</span>}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function LearningFilters({
  filters,
  weeks,
  sections,
  onFilters,
  onTrack,
}: {
  filters: LessonFilters;
  weeks: string[];
  sections: Section[];
  onFilters: (filters: LessonFilters) => void;
  onTrack: (sectionId: string) => void;
}) {
  return (
    <div className="learning-filters">
      <label>
        <span>Tuần</span>
        <select value={filters.week} onChange={(event) => onFilters({ ...filters, week: event.target.value })}>
          <option value="">Tất cả tuần</option>
          {weeks.map((week) => <option value={week} key={week}>{week}</option>)}
        </select>
      </label>
      <label>
        <span>Loại bài giảng</span>
        <select value={filters.kind} onChange={(event) => onFilters({ ...filters, kind: event.target.value })}>
          <option value="">Tất cả loại bài</option>
          <option value="Thầy Vinh dạy mới">Thầy Vinh dạy mới</option>
          <option value="Bài giảng ôn tập">Bài giảng ôn tập</option>
          <option value="Bài giảng đề bài tập">Bài giảng đề bài tập</option>
        </select>
      </label>
      <label>
        <span>Lộ trình</span>
        <select value={filters.sectionId} onChange={(event) => onTrack(event.target.value)}>
          <option value="">Tất cả lộ trình</option>
          {sections.map((section) => <option value={section.id} key={section.id}>{section.title.replace("Lộ trình ", "")}</option>)}
        </select>
      </label>
      <button className="filter-reset" type="button" onClick={() => onFilters({ week: "", kind: "", sectionId: "" })}>
        Xóa lọc
      </button>
    </div>
  );
}

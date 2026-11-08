"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { BookOpen, CheckCircle2, Clock, Download, ExternalLink, Play, Save } from "lucide-react";
import { getVideoDownloadUrlAction, saveProgressAction } from "@/app/actions";
import { BrandedVideo, SafeBrandImage } from "@/components/BrandedMedia";
import type { AppUser, CourseDetail, Lesson, ProgressSummary, Section } from "@/lib/types";
import { providerLabel } from "@/lib/video";

type Props = {
  course: CourseDetail;
  user: AppUser;
};

type LessonFilters = {
  week: string;
  kind: string;
  sectionId: string;
};

function findInitial(course: CourseDetail) {
  const last = course.progress?.lastLessonId;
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

export function LearningPlayer({ course: initialCourse, user }: Props) {
  const initial = useMemo(() => findInitial(initialCourse), [initialCourse]);
  const [course, setCourse] = useState(initialCourse);
  const [sectionIndex, setSectionIndex] = useState(initial.sectionIndex);
  const [lessonIndex, setLessonIndex] = useState(initial.lessonIndex);
  const [openSections, setOpenSections] = useState(() => initialCourse.sections.map((_, index) => index === initial.sectionIndex));
  const [filters, setFilters] = useState<LessonFilters>({ week: "", kind: "", sectionId: "" });
  const [notice, setNotice] = useState("");
  const [isPending, startTransition] = useTransition();
  const lastAutosave = useRef(0);

  const section = course.sections[sectionIndex] || course.sections[0];
  const lesson = section?.lessons?.[lessonIndex] || section?.lessons?.[0];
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
    setSectionIndex(nextSection);
    setLessonIndex(nextLesson);
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "instant" }));
  }

  function markComplete() {
    if (!lesson) return;
    const now = new Date().toISOString();
    const optimistic = {
      ...lesson,
      progress: {
        id: lesson.progress?.id || `local_${Date.now()}`,
        userId: user.id,
        courseId: course.id,
        lessonId: lesson.id,
        status: "completed" as const,
        watchSeconds: lesson.progress?.watchSeconds || 0,
        completedAt: lesson.progress?.completedAt || now,
        lastWatchedAt: now,
        updatedAt: now,
      },
    };
    patchLesson(optimistic);
    setNotice("Đã đánh dấu hoàn thành.");
    startTransition(async () => {
      try {
        const saved = await saveProgressAction({ courseId: course.id, lessonId: lesson.id, status: "completed" });
        patchLesson({ ...optimistic, progress: saved });
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Không lưu được tiến độ.");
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
    <main className="learning-page">
      <div className="learning-page-title"><BookOpen size={23} /><span>Tiếp tục học</span></div>
      <div className="learning-layout">
        <section className="video-card">
        <VideoFrame key={lesson.id} lesson={lesson} watermark={user.email} onTime={onVideoTime} onEnded={markComplete} />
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
            <button className="btn green" type="button" onClick={markComplete} disabled={isPending}>
              <CheckCircle2 size={16} />
              Đánh dấu hoàn thành
            </button>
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
          {course.accessModel === "free_membership" ? (
            <section className="free-course-next-step" aria-label="Tìm hiểu Math Coaching">
              <div>
                <strong>Phụ huynh muốn con có lộ trình kèm cặp riêng?</strong>
                <p>Math Coaching là chương trình độc lập. Xem thông tin khi gia đình thấy phù hợp; tài khoản quà tặng Free vẫn giữ nguyên.</p>
              </div>
              <Link className="btn green" href="https://thayvinhtoan.vn/mathcoaching">Tìm hiểu Math Coaching</Link>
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
      </div>
    </main>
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
  const [playingEmbed, setPlayingEmbed] = useState(false);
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
    if (!playingEmbed) return <div className="video-box embed-preview"><SafeBrandImage src={lesson.thumb || provider.thumb} alt={lesson.title} /><button className="video-start-button" type="button" onClick={() => setPlayingEmbed(true)}><Play size={40} /><span>Phát bài học</span><small>{lesson.title}</small></button></div>;
    return (
      <div className="video-box protected-video" onContextMenu={(event) => event.preventDefault()}>
        <iframe
          loading="lazy"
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

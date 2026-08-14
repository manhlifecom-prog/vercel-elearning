"use client";

/* eslint-disable @next/next/no-img-element */

import { FormEvent, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileVideo,
  Pencil,
  Play,
  RefreshCcw,
  Save,
  Star,
  UploadCloud,
  X,
} from "lucide-react";
import {
  adminSaveCourseAction,
  adminSaveSectionAction,
  completeVideoUploadAction,
  createVideoUploadAction,
  getVideoDownloadUrlAction,
  refreshVideoAssetStatusAction,
  updateLessonInlineAction,
} from "@/app/actions";
import type { AppUser, CourseDetail, Lesson, RowStatus, Section, VideoAsset } from "@/lib/types";
import { getVideoProviderInfo, providerLabel } from "@/lib/video";
import { BrandedVideo, SafeBrandImage } from "@/components/BrandedMedia";

type Drawer =
  | { type: "course" }
  | { type: "section"; section: Section; sectionIndex: number }
  | { type: "lesson"; section: Section; lesson: Lesson; sectionIndex: number; lessonIndex: number }
  | null;

export function CourseStudio({
  initialCourse,
  initialAssets,
}: {
  initialCourse: CourseDetail;
  initialAssets: VideoAsset[];
  user: AppUser;
}) {
  const [course, setCourse] = useState(initialCourse);
  const [assets, setAssets] = useState(initialAssets);
  const [sectionIndex, setSectionIndex] = useState(0);
  const [lessonIndex, setLessonIndex] = useState(0);
  const [editMode, setEditMode] = useState(true);
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [notice, setNotice] = useState("");
  const [uploadingAssetId, setUploadingAssetId] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isPending, startTransition] = useTransition();

  const section = course.sections[sectionIndex] || course.sections[0];
  const lesson = section?.lessons?.[lessonIndex] || section?.lessons?.[0];
  const activeAssets = useMemo(() => assets.filter((asset) => asset.courseId === course.id).slice(0, 80), [assets, course.id]);

  function setLesson(next: Lesson) {
    setCourse((current) => ({
      ...current,
      sections: current.sections.map((item) => ({
        ...item,
        lessons: item.lessons?.map((candidate) => (candidate.id === next.id ? next : candidate)) || [],
      })),
    }));
  }

  function setSection(next: Section) {
    setCourse((current) => ({
      ...current,
      sections: current.sections.map((item) => (item.id === next.id ? { ...item, ...next } : item)),
    }));
  }

  function applyAssetToLesson(asset: VideoAsset) {
    setAssets((current) => {
      const exists = current.some((item) => item.id === asset.id);
      return exists ? current.map((item) => (item.id === asset.id ? asset : item)) : [asset, ...current];
    });

    if (!asset.lessonId) return;
    course.sections.forEach((item) => {
      item.lessons?.forEach((candidate) => {
        if (candidate.id !== asset.lessonId) return;
        const src = asset.streamPlaybackUrl || candidate.src;
        setLesson({
          ...candidate,
          src,
          thumb: asset.thumbnailUrl || candidate.thumb,
          videoAssetId: asset.id,
          videoAsset: asset,
          downloadEnabled: asset.downloadEnabled,
          provider: getVideoProviderInfo(src),
        });
      });
    });
  }

  function chooseLesson(nextSectionIndex: number, nextLessonIndex: number) {
    setSectionIndex(nextSectionIndex);
    setLessonIndex(nextLessonIndex);
    const nextSection = course.sections[nextSectionIndex];
    const nextLesson = nextSection?.lessons?.[nextLessonIndex];
    if (editMode && nextSection && nextLesson) {
      setDrawer({ type: "lesson", section: nextSection, lesson: nextLesson, sectionIndex: nextSectionIndex, lessonIndex: nextLessonIndex });
    }
  }

  function saveCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      try {
        await adminSaveCourseAction(form);
        setCourse((current) => ({
          ...current,
          title: String(form.get("title") || current.title),
          subtitle: String(form.get("subtitle") || current.subtitle),
          description: String(form.get("description") || current.description),
          coverUrl: String(form.get("coverUrl") || current.coverUrl),
          status: String(form.get("status") || current.status) as RowStatus,
          sortOrder: Number(form.get("sortOrder") || current.sortOrder),
        }));
        setNotice("Đã lưu khóa học.");
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Không lưu được khóa học.");
      }
    });
  }

  function saveSection(event: FormEvent<HTMLFormElement>, current: Section) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      try {
        await adminSaveSectionAction(form);
        const next = {
          ...current,
          title: String(form.get("title") || current.title),
          description: String(form.get("description") || current.description),
          totalDuration: String(form.get("totalDuration") || current.totalDuration),
          status: String(form.get("status") || current.status) as RowStatus,
          sortOrder: Number(form.get("sortOrder") || current.sortOrder),
        };
        setSection(next);
        setDrawer({ type: "section", section: next, sectionIndex });
        setNotice("Đã lưu phần học.");
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Không lưu được phần học.");
      }
    });
  }

  function saveLesson(event: FormEvent<HTMLFormElement>, current: Lesson) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = {
      id: current.id,
      courseId: current.courseId,
      sectionId: String(form.get("sectionId") || current.sectionId),
      title: String(form.get("title") || ""),
      duration: String(form.get("duration") || ""),
      label: String(form.get("label") || ""),
      intro: String(form.get("intro") || ""),
      status: String(form.get("status") || "active") as RowStatus,
      sortOrder: Number(form.get("sortOrder") || 0),
      isImportant: form.get("isImportant") === "on",
      downloadEnabled: form.get("downloadEnabled") === "on",
      src: String(form.get("src") || ""),
    };

    const optimistic = {
      ...current,
      ...payload,
      provider: getVideoProviderInfo(payload.src),
    };
    setLesson(optimistic);
    setNotice("Đang lưu bài học...");

    startTransition(async () => {
      try {
        const saved = await updateLessonInlineAction(payload);
        const merged = "src" in saved ? { ...optimistic, ...saved } : optimistic;
        setLesson({
          ...merged,
          provider: getVideoProviderInfo(merged.src),
        });
        setNotice("Đã lưu bài học.");
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Không lưu được bài học.");
      }
    });
  }

  function quickUpdate(current: Lesson, patch: Partial<Lesson>) {
    const next = { ...current, ...patch, provider: getVideoProviderInfo(patch.src || current.src) };
    setLesson(next);
    startTransition(async () => {
      try {
        await updateLessonInlineAction({
          id: current.id,
          courseId: current.courseId,
          status: next.status,
          isImportant: next.isImportant,
          downloadEnabled: next.downloadEnabled,
        });
        setNotice("Đã cập nhật bài học.");
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Không cập nhật được bài học.");
      }
    });
  }

  function uploadFile(file: File, target: Lesson) {
    setNotice("Đang tạo phiên upload...");
    setUploadProgress(0);
    startTransition(async () => {
      try {
        const ticket = await createVideoUploadAction({
          courseId: course.id,
          sectionId: target.sectionId,
          lessonId: target.id,
          title: target.title || file.name,
          filename: file.name,
          sizeBytes: file.size,
          mimeType: file.type || "video/mp4",
          downloadEnabled: target.downloadEnabled,
        });

        setUploadingAssetId(ticket.asset.id);
        setAssets((current) => [ticket.asset, ...current.filter((asset) => asset.id !== ticket.asset.id)]);

        if (ticket.demoMode || ticket.uploadUrl.startsWith("demo://")) {
          setUploadProgress(100);
        } else {
          await putFileToSignedUrl(ticket.uploadUrl, file, ticket.headers, setUploadProgress);
        }

        setNotice("Đã upload file gốc. Đang gửi Cloudflare Stream xử lý...");
        const asset = await completeVideoUploadAction(ticket.asset.id);
        applyAssetToLesson(asset);
        setUploadingAssetId("");
        setNotice(asset.streamStatus === "ready" ? "Video đã sẵn sàng." : "Video đang được Cloudflare xử lý.");
      } catch (error) {
        setUploadingAssetId("");
        setNotice(error instanceof Error ? error.message : "Upload video không thành công.");
      }
    });
  }

  function refreshAsset(assetId: string) {
    startTransition(async () => {
      try {
        const asset = await refreshVideoAssetStatusAction(assetId);
        applyAssetToLesson(asset);
        setNotice(asset.streamStatus === "ready" ? "Video đã sẵn sàng." : "Video vẫn đang xử lý.");
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Không đọc được trạng thái video.");
      }
    });
  }

  function downloadAsset(assetId: string) {
    startTransition(async () => {
      try {
        const result = await getVideoDownloadUrlAction(assetId);
        window.open(result.url, "_blank", "noopener,noreferrer");
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Không tạo được link tải.");
      }
    });
  }

  return (
    <main className="studio-page">
      <div className="studio-bar">
        <button className="studio-title" type="button" onClick={() => editMode && setDrawer({ type: "course" })}>
          <span>Course Studio</span>
          <strong>{course.title}</strong>
        </button>
        <div className="studio-actions">
          <Link className="btn secondary" href={`/learn/${course.id}`} target="_blank">
            <Eye size={16} />
            Xem trang học
          </Link>
          <button className={`btn ${editMode ? "" : "secondary"}`} type="button" onClick={() => setEditMode((value) => !value)}>
            {editMode ? <Pencil size={16} /> : <Eye size={16} />}
            {editMode ? "Chỉnh sửa" : "Xem như học viên"}
          </button>
        </div>
      </div>

      {notice ? <div className={notice.includes("Không") || notice.includes("chưa") ? "message error studio-message" : "message studio-message"}>{notice}</div> : null}

      <div className="learning-layout studio-layout">
        <section className={`video-card ${editMode ? "studio-editing" : ""}`}>
          {lesson ? <StudioVideoFrame lesson={lesson} /> : <div className="empty-state">Khóa học này chưa có video.</div>}
          <div className="video-content">
            <button className="studio-edit-target lesson-label" type="button" onClick={() => section && editMode && setDrawer({ type: "section", section, sectionIndex })}>
              {section?.title || "Chưa có phần học"}
            </button>
            <button className="studio-edit-heading" type="button" onClick={() => lesson && section && editMode && setDrawer({ type: "lesson", section, lesson, sectionIndex, lessonIndex })}>
              <h1>{lesson?.title || "Chưa có bài học"}</h1>
            </button>
            <div className="sub-info">
              <span>{lesson?.duration || "Đang cập nhật"}</span>
              <span>{lesson ? providerLabel(lesson.provider) : "Video"}</span>
              {lesson?.videoAsset ? <span>Cloudflare: {assetStatusLabel(lesson.videoAsset.streamStatus)}</span> : null}
            </div>
            <p className="video-description">{lesson?.intro || "Chọn một bài trong playlist để xem hoặc chỉnh sửa."}</p>
            {editMode && lesson ? (
              <div className="lesson-actions">
                <button className="btn" type="button" onClick={() => section && setDrawer({ type: "lesson", section, lesson, sectionIndex, lessonIndex })}>
                  <Pencil size={16} />
                  Chỉnh bài này
                </button>
                <label className="btn secondary upload-inline">
                  <UploadCloud size={16} />
                  Thay video
                  <input type="file" accept="video/*" onChange={(event) => event.target.files?.[0] && uploadFile(event.target.files[0], lesson)} />
                </label>
                <button className="btn secondary" type="button" onClick={() => quickUpdate(lesson, { status: lesson.status === "active" ? "archived" : "active" })}>
                  {lesson.status === "active" ? <EyeOff size={16} /> : <Eye size={16} />}
                  {lesson.status === "active" ? "Ẩn bài" : "Hiện bài"}
                </button>
                <button className="btn secondary" type="button" onClick={() => quickUpdate(lesson, { isImportant: !lesson.isImportant })}>
                  <Star size={16} />
                  {lesson.isImportant ? "Bỏ ghim" : "Ghim"}
                </button>
              </div>
            ) : null}
            {uploadingAssetId ? (
              <div className="upload-progress">
                <span style={{ width: `${uploadProgress}%` }} />
              </div>
            ) : null}
          </div>
        </section>

        <aside className="sidebar studio-sidebar">
          <div className="playlist-card">
            <div className="playlist-top">
              <div>
                <div className="playlist-title">Danh mục bài học</div>
                <div className="playlist-subtitle">{editMode ? "Bấm vào bài để sửa nhanh" : course.title}</div>
              </div>
              <button className="round-edit" type="button" onClick={() => setDrawer({ type: "course" })} aria-label="Sửa khóa học">
                <Pencil size={15} />
              </button>
            </div>
            <div className="desktop-section-list">
              {course.sections.map((item, itemIndex) => (
                <div className={`desktop-section-group ${itemIndex === sectionIndex ? "active" : ""}`} key={item.id}>
                  <button
                    className="desktop-section-btn"
                    type="button"
                    onClick={() => {
                      setSectionIndex(itemIndex);
                      if (editMode) setDrawer({ type: "section", section: item, sectionIndex: itemIndex });
                    }}
                  >
                    <span>
                      <span className="desktop-section-title">{item.title}</span>
                      <span className="desktop-section-meta">{item.lessons?.length || 0} video - {item.totalDuration || "Đang cập nhật"}</span>
                    </span>
                    {editMode ? <Pencil size={15} /> : <span className="collapse-icon">+</span>}
                  </button>
                  <div className="lesson-list">
                    {(item.lessons || []).slice(0, 160).map((candidate, candidateIndex) => (
                      <button
                        className={`lesson-item studio-lesson ${itemIndex === sectionIndex && candidateIndex === lessonIndex ? "active" : ""} ${candidate.status !== "active" ? "muted" : ""}`}
                        type="button"
                        key={candidate.id}
                        onClick={() => chooseLesson(itemIndex, candidateIndex)}
                      >
                        <span className="thumb">
                          {candidate.thumb ? <SafeBrandImage src={candidate.thumb} alt="" /> : providerLabel(candidate.provider)}
                          <span className="thumb-play"><Play size={14} fill="currentColor" /></span>
                        </span>
                        <span>
                          <span className="lesson-name">{candidate.title}</span>
                          <span className="lesson-badges">
                            <span className="tag blue">{candidate.duration || "Đang cập nhật"}</span>
                            {candidate.videoAsset ? <span className={`tag ${candidate.videoAsset.streamStatus === "ready" ? "green" : "orange"}`}>{assetStatusLabel(candidate.videoAsset.streamStatus)}</span> : null}
                            {candidate.status !== "active" ? <span className="tag">Đang ẩn</span> : null}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <section className="asset-library">
        <div>
          <h2>Video Library</h2>
          <p>File gốc nằm ở Cloudflare R2, bản phát học viên nằm ở Cloudflare Stream.</p>
        </div>
        <div className="asset-grid">
          {activeAssets.length ? (
            activeAssets.map((asset) => (
              <div className="asset-row" key={asset.id}>
                <div className="asset-thumb">
                  {asset.thumbnailUrl ? <img src={asset.thumbnailUrl} alt="" /> : <FileVideo size={22} />}
                </div>
                <div>
                  <strong>{asset.title}</strong>
                  <span>{asset.originalFilename || asset.r2Key}</span>
                </div>
                <span className={`tag ${asset.streamStatus === "ready" ? "green" : asset.streamStatus === "error" ? "" : "orange"}`}>{assetStatusLabel(asset.streamStatus)}</span>
                <button className="btn small secondary" type="button" onClick={() => refreshAsset(asset.id)} disabled={isPending}>
                  <RefreshCcw size={14} />
                  Refresh
                </button>
                <button className="btn small secondary" type="button" onClick={() => downloadAsset(asset.id)} disabled={isPending}>
                  <Download size={14} />
                  Tải gốc
                </button>
              </div>
            ))
          ) : (
            <div className="empty-state small">Chưa có video upload trực tiếp trong khóa này.</div>
          )}
        </div>
      </section>

      {drawer ? (
        <EditorDrawer
          drawer={drawer}
          course={course}
          onClose={() => setDrawer(null)}
          onSaveCourse={saveCourse}
          onSaveSection={saveSection}
          onSaveLesson={saveLesson}
          onUpload={uploadFile}
          onDownload={downloadAsset}
          onRefresh={refreshAsset}
          isPending={isPending}
        />
      ) : null}
    </main>
  );
}

function EditorDrawer({
  drawer,
  course,
  onClose,
  onSaveCourse,
  onSaveSection,
  onSaveLesson,
  onUpload,
  onDownload,
  onRefresh,
  isPending,
}: {
  drawer: Drawer;
  course: CourseDetail;
  onClose: () => void;
  onSaveCourse: (event: FormEvent<HTMLFormElement>) => void;
  onSaveSection: (event: FormEvent<HTMLFormElement>, section: Section) => void;
  onSaveLesson: (event: FormEvent<HTMLFormElement>, lesson: Lesson) => void;
  onUpload: (file: File, lesson: Lesson) => void;
  onDownload: (assetId: string) => void;
  onRefresh: (assetId: string) => void;
  isPending: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  if (!drawer) return null;

  return (
    <>
      <button className="drawer-backdrop" type="button" aria-label="Đóng" onClick={onClose} />
      <aside className="editor-drawer">
        <div className="drawer-head">
          <div>
            <span>Course Studio</span>
            <h2>{drawer.type === "course" ? "Sửa khóa học" : drawer.type === "section" ? "Sửa phần học" : "Sửa bài học"}</h2>
          </div>
          <button className="round-edit" type="button" onClick={onClose} aria-label="Đóng">
            <X size={16} />
          </button>
        </div>

        {drawer.type === "course" ? (
          <form className="drawer-form" onSubmit={onSaveCourse}>
            <input type="hidden" name="id" value={course.id} />
            <label className="field"><span>Tên khóa học</span><input name="title" defaultValue={course.title} required /></label>
            <label className="field"><span>Mô tả ngắn</span><input name="subtitle" defaultValue={course.subtitle} /></label>
            <label className="field"><span>Mô tả chi tiết</span><textarea name="description" rows={4} defaultValue={course.description} /></label>
            <label className="field"><span>Ảnh bìa</span><input name="coverUrl" defaultValue={course.coverUrl} /></label>
            <label className="field"><span>Trạng thái</span><select name="status" defaultValue={course.status}><option value="active">Hiện</option><option value="draft">Nháp</option><option value="archived">Ẩn</option></select></label>
            <label className="field"><span>Thứ tự</span><input name="sortOrder" type="number" defaultValue={course.sortOrder} /></label>
            <button className="btn" type="submit" disabled={isPending}><Save size={16} /> Lưu khóa học</button>
          </form>
        ) : null}

        {drawer.type === "section" ? (
          <form className="drawer-form" onSubmit={(event) => onSaveSection(event, drawer.section)}>
            <input type="hidden" name="id" value={drawer.section.id} />
            <input type="hidden" name="courseId" value={course.id} />
            <label className="field"><span>Tiêu đề phần</span><input name="title" defaultValue={drawer.section.title} required /></label>
            <label className="field"><span>Mô tả</span><textarea name="description" rows={4} defaultValue={drawer.section.description} /></label>
            <label className="field"><span>Tổng thời lượng</span><input name="totalDuration" defaultValue={drawer.section.totalDuration} /></label>
            <label className="field"><span>Trạng thái</span><select name="status" defaultValue={drawer.section.status}><option value="active">Hiện</option><option value="draft">Nháp</option><option value="archived">Ẩn</option></select></label>
            <label className="field"><span>Thứ tự</span><input name="sortOrder" type="number" defaultValue={drawer.section.sortOrder} /></label>
            <button className="btn" type="submit" disabled={isPending}><Save size={16} /> Lưu phần học</button>
          </form>
        ) : null}

        {drawer.type === "lesson" ? (
          <form className="drawer-form" onSubmit={(event) => onSaveLesson(event, drawer.lesson)}>
            <label className="field"><span>Tiêu đề bài học</span><input name="title" defaultValue={drawer.lesson.title} required /></label>
            <label className="field"><span>Phần học</span><select name="sectionId" defaultValue={drawer.lesson.sectionId}>{course.sections.map((section) => <option value={section.id} key={section.id}>{section.title}</option>)}</select></label>
            <div className="drawer-two">
              <label className="field"><span>Label</span><input name="label" defaultValue={drawer.lesson.label} /></label>
              <label className="field"><span>Thời lượng</span><input name="duration" defaultValue={drawer.lesson.duration} /></label>
            </div>
            <label className="field"><span>Link video cũ hoặc embed</span><input name="src" defaultValue={drawer.lesson.src} placeholder="YouTube, GHL, Loom, Wistia, mp4..." /></label>
            <label className="field"><span>Mô tả</span><textarea name="intro" rows={4} defaultValue={drawer.lesson.intro} /></label>
            <div className="drawer-two">
              <label className="field"><span>Trạng thái</span><select name="status" defaultValue={drawer.lesson.status}><option value="active">Hiện</option><option value="draft">Nháp</option><option value="archived">Ẩn</option></select></label>
              <label className="field"><span>Thứ tự</span><input name="sortOrder" type="number" defaultValue={drawer.lesson.sortOrder} /></label>
            </div>
            <label className="check-field"><input name="isImportant" type="checkbox" defaultChecked={drawer.lesson.isImportant} /> Ghim quan trọng</label>
            <label className="check-field"><input name="downloadEnabled" type="checkbox" defaultChecked={drawer.lesson.downloadEnabled} /> Cho học viên tải video gốc</label>

            <div className="upload-dropzone" onClick={() => fileRef.current?.click()}>
              <UploadCloud size={22} />
              <strong>Upload hoặc thay video bằng Cloudflare</strong>
              <span>Chọn file MP4/WebM/MOV. File sẽ upload thẳng lên R2, không đi qua Vercel.</span>
              <input
                ref={fileRef}
                type="file"
                accept="video/*"
                onChange={(event) => event.target.files?.[0] && onUpload(event.target.files[0], drawer.lesson)}
              />
            </div>

            {drawer.lesson.videoAsset ? (
              <div className="asset-mini">
                <div>
                  <strong>{drawer.lesson.videoAsset.title}</strong>
                  <span>{assetStatusLabel(drawer.lesson.videoAsset.streamStatus)}</span>
                </div>
                <button className="btn small secondary" type="button" onClick={() => onRefresh(drawer.lesson.videoAssetId || "")} disabled={isPending}>
                  <RefreshCcw size={14} /> Refresh
                </button>
                <button className="btn small secondary" type="button" onClick={() => onDownload(drawer.lesson.videoAssetId || "")} disabled={isPending}>
                  <Download size={14} /> Tải gốc
                </button>
              </div>
            ) : null}

            <button className="btn" type="submit" disabled={isPending}><Save size={16} /> Lưu bài học</button>
          </form>
        ) : null}
      </aside>
    </>
  );
}

function StudioVideoFrame({ lesson }: { lesson: Lesson }) {
  const provider = lesson.provider;
  if (provider.type === "video") {
    return <BrandedVideo src={provider.embed || lesson.src} poster={lesson.thumb} title={lesson.title} />;
  }

  if (provider.type === "iframe") {
    return (
      <div className="video-box">
        <iframe src={provider.embed} title={lesson.title} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen />
      </div>
    );
  }

  return (
    <div className="video-box">
      <div className="video-fallback">
        <div>
          <h3>Chưa có video nhúng</h3>
          <p>Dán link video hoặc upload file trực tiếp trong drawer chỉnh sửa.</p>
          {lesson.src ? (
            <Link className="btn" href={lesson.src} target="_blank" rel="noopener">
              <ExternalLink size={16} />
              Mở link
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function putFileToSignedUrl(url: string, file: File, headers: Record<string, string>, onProgress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    Object.entries(headers).forEach(([key, value]) => request.setRequestHeader(key, value));
    request.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new Error(`Upload R2 lỗi ${request.status}.`));
    };
    request.onerror = () => reject(new Error("Không upload được file lên R2."));
    request.send(file);
  });
}

function assetStatusLabel(status: VideoAsset["streamStatus"]) {
  if (status === "ready") return "Sẵn sàng";
  if (status === "processing") return "Đang xử lý";
  if (status === "error") return "Lỗi";
  return "Đang tải lên";
}

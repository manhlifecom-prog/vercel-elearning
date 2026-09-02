export type UserRole = "admin" | "student";
export type RowStatus = "active" | "draft" | "archived" | "inactive";
export type ProgressStatus = "in_progress" | "completed";
export type CourseAccessModel = "free_membership" | "paid_entitlement";
export type CatalogVisibility = "public" | "private";

export type AppUser = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: RowStatus;
  crmStudentId?: string;
  phone?: string;
  currentGrade?: number | null;
  accountSource?: string;
  approvedAt?: string;
};

export type ProviderInfo = {
  type: "iframe" | "video" | "link";
  provider: "youtube" | "loom" | "wistia" | "cloudflare-stream" | "google-drive" | "file" | "external" | "empty";
  embed: string;
  thumb: string;
  canEmbed: boolean;
};

export type Course = {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  coverUrl: string;
  status: RowStatus;
  sortOrder: number;
  accessModel?: CourseAccessModel;
  catalogVisibility?: CatalogVisibility;
  salesUrl?: string;
  lessonCount?: number;
  progress?: ProgressSummary;
};

export type PublicCourse = Pick<Course, "id" | "title" | "subtitle" | "description" | "coverUrl" | "sortOrder"> & {
  accessModel: CourseAccessModel;
  salesUrl: string;
};

export type Section = {
  id: string;
  courseId: string;
  title: string;
  description: string;
  status: RowStatus;
  sortOrder: number;
  totalDuration: string;
  lessons?: Lesson[];
};

export type Lesson = {
  id: string;
  sectionId: string;
  courseId: string;
  title: string;
  duration: string;
  label: string;
  src: string;
  thumb: string;
  registerUrl: string;
  intro: string;
  isImportant: boolean;
  status: RowStatus;
  sortOrder: number;
  provider: ProviderInfo;
  videoAssetId?: string;
  videoAsset?: VideoAsset | null;
  downloadEnabled?: boolean;
  progress?: ProgressRecord | null;
  contentMode?: "video" | "slides";
  slides?: LessonSlide[];
};

export type LessonSlide = {
  id: string;
  title: string;
  eyebrow?: string;
  paragraphs?: string[];
  bullets?: string[];
  imageUrl?: string;
  imageAlt?: string;
  video?: {
    assetId: string;
    provider: "cloudflare-stream" | "file";
    src: string;
    poster?: string;
  };
};

export type VideoAssetStatus = "uploading" | "processing" | "ready" | "error";

export type VideoAsset = {
  id: string;
  courseId: string;
  sectionId: string;
  lessonId: string;
  title: string;
  sourceType: "r2_stream" | "external";
  r2Key: string;
  streamUid: string;
  streamStatus: VideoAssetStatus;
  streamPlaybackUrl: string;
  thumbnailUrl: string;
  originalFilename: string;
  sizeBytes: number;
  mimeType: string;
  downloadEnabled: boolean;
  errorMessage: string;
  createdAt: string;
  updatedAt: string;
};

export type VideoUploadMeta = {
  courseId: string;
  sectionId: string;
  lessonId?: string;
  title: string;
  filename: string;
  sizeBytes: number;
  mimeType: string;
  downloadEnabled?: boolean;
};

export type VideoUploadTicket = {
  asset: VideoAsset;
  uploadUrl: string;
  method: "PUT";
  headers: Record<string, string>;
  demoMode?: boolean;
};

export type Enrollment = {
  id: string;
  userId: string;
  email: string;
  courseId: string;
  status: RowStatus;
  courseTitle?: string;
  accessStartsAt?: string;
  accessExpiresAt?: string;
  accessDays?: number;
  activationSource?: string;
  crmOrderId?: string;
  grantedBy?: string;
  note?: string;
};

export type MemberAccessState = "active" | "expiring" | "expired" | "pending" | "suspended";

export type MemberAccount = {
  userId: string;
  email: string;
  name: string;
  status: RowStatus;
  crmStudentId: string;
  phone: string;
  currentGrade: number | null;
  grantedGrades: number[];
  accountSource: string;
  approvedAt: string;
  courseIds: string[];
  courseTitles: string[];
  accessStartsAt: string;
  accessExpiresAt: string;
  accessDays: number;
  accessState: MemberAccessState;
  remainingDays: number;
  sessionActive: boolean;
  lastSeenAt: string;
};

export type MemberProvisionInput = {
  email: string;
  name: string;
  currentGrade?: number | null;
  grades?: number[];
  entitlementScope?: "grade" | "paid_membership";
  entitlementProduct?: "math_coaching_video_199k" | "webinar_vip_199k";
  durationDays?: number;
  accessStartsAt?: string;
  password?: string;
  issuePassword?: boolean;
  crmStudentId?: string;
  crmOrderId?: string;
  phone?: string;
  activationSource?: "manual" | "crm_manual" | "crm_auto";
  verifiedPayment?: boolean;
  paymentEvidenceId?: string;
  extendExisting?: boolean;
  note?: string;
};

export type MemberProvisionResult = {
  ok: true;
  created: boolean;
  temporaryPassword?: string;
  member: MemberAccount;
  entitlementVerification?: {
    product: "math_coaching_video_199k" | "webinar_vip_199k";
    mappingVersion: string;
    courseIds: string[];
    requiredLessonCount: number;
    verifiedLessonCount: number;
    exactProductAssetsVerified: true;
  };
};

export type ProgressRecord = {
  id: string;
  userId: string;
  courseId: string;
  lessonId: string;
  status: ProgressStatus;
  watchSeconds: number;
  completedAt: string;
  lastWatchedAt: string;
  updatedAt: string;
};

export type ProgressSummary = {
  completedCount: number;
  lessonCount: number;
  percent: number;
  lastLessonId: string;
};

export type CourseDetail = Course & {
  sections: Section[];
};

export type AdminOverview = {
  counts: {
    users: number;
    courses: number;
    lessons: number;
    enrollments: number;
  };
  courses: Course[];
};

export type AdminData = AdminOverview & {
  users: AppUser[];
  sections: Section[];
  lessons: Lesson[];
  enrollments: Enrollment[];
  videoAssets: VideoAsset[];
  members: MemberAccount[];
};

export type LessonInput = {
  id?: string;
  courseId: string;
  sectionId: string;
  title: string;
  src: string;
  duration?: string;
  label?: string;
  intro?: string;
  status?: RowStatus;
  sortOrder?: number;
  isImportant?: boolean;
  downloadEnabled?: boolean;
  videoAssetId?: string;
};

export type LessonInlineInput = {
  id: string;
  courseId: string;
  sectionId?: string;
  title?: string;
  duration?: string;
  label?: string;
  intro?: string;
  status?: RowStatus;
  sortOrder?: number;
  isImportant?: boolean;
  downloadEnabled?: boolean;
  src?: string;
};

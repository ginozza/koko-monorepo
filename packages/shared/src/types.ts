// ======================
// API Endpoint Contracts
// ======================

// Auth
export interface AuthLoginRequest { email: string; password: string; }
export interface AuthLoginResponse { token: string; user: User; authMethod: string; requiresBilling?: boolean; }
export interface AuthRegisterRequest { email: string; password: string; username: string; }
export interface AuthRegisterResponse { token: string; user: User; authMethod: string; requiresBilling?: boolean; }
export interface AuthMeResponse extends User {}

// User
export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  avatarPreset: number;
  role: Role;
  plan: Plan;
  university?: string;
  bio?: string;
  links?: string[];
  isActive?: boolean;
  globalXp?: number;
  level?: number;
  streak?: number;
  achievements?: string[];
}

// Learning Paths
export interface ListLearningPathsResponse { items: LearningPath[]; }
export interface GetLearningPathResponse extends LearningPath {}

// Guided Courses
export interface ListGuidedCoursesResponse { items: GuidedCourse[]; }
export interface GetGuidedCourseResponse extends GuidedCourse {}

// Modules
export interface GetModuleResponse extends Module {}

// Lessons
export interface GetLessonResponse extends Lesson {}

// Content
export interface GetContentResponse extends ContentItem {}

// Progress
export interface GetCourseProgressResponse extends CourseProgress {}
export interface ListMyCourseProgressResponse { items: CourseProgress[]; }

// Shop
export interface ShopItem {
  id: string;
  kind: string;
  name: string;
  description: string;
  xpPrice: number;
  rarity: string;
  preview: string;
}
export interface ListShopItemsResponse { items: ShopItem[]; }

// Submission/Execution
export interface ExecuteRequest {
  language: string;
  runtimeProfile?: string;
  code: string;
  stdin?: string;
  timeoutSeconds?: number;
}
export interface SubmissionQuota {
  applies: boolean;
  creditsRemaining?: number;
  rateLimitRemaining: number;
  retryAfterSeconds?: number;
}
export interface SubmissionTestCaseResult {
  input: string;
  expected: string;
  actual: string;
  passed: boolean;
}
export interface SubmissionResult {
  contentId: string;
  passed: boolean;
  score: number;
  xpAwarded: number;
  feedback: string;
}
export interface SubmissionReport {
  result: SubmissionResult;
  testCases: SubmissionTestCaseResult[];
  runtimeMs: number;
  timeoutSeconds: number;
  quota: SubmissionQuota;
}

// Community
export interface CommunityPost {
  id: string;
  authorId: string;
  author: string;
  category: string;
  title: string;
  body: string;
  createdAt: string;
}
export interface CommunityReply {
  id: string;
  postId: string;
  authorId: string;
  author: string;
  authorAvatarPreset: number;
  body: string;
  verifiedByMonitor: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt: string;
}
export interface ListPostsResponse { items: CommunityPost[]; }
export interface ListPostRepliesResponse { items: CommunityReply[]; }

// Mentorías
export type SessionPlatform = "meet" | "teams" | "skype" | "zoom" | "jitsi" | "other";
export type SessionStatus = "upcoming" | "live" | "ended";

export interface MentoringSession {
  id: string;
  monitorId: string;
  monitorName: string;
  monitorUsername: string;
  courseId?: string;
  courseIds?: string[];
  title: string;
  description: string;
  platform: SessionPlatform;
  sessionUrl: string;
  recordingUrl?: string;
  scheduledAt: string;
  durationMinutes: number;
  status: SessionStatus;
  maxAttendees: number;
  currentAttendees: number;
  pricePerSeat: number;
  createdAt: string;
  updatedAt: string;
}
export interface ListMentoringSessionsResponse { items: MentoringSession[]; }
export type Domain = "compilers" | "operating-systems" | "ai" | "data-structures" | "networks" | "databases" | "cybersecurity";
export type Plan = "base" | "guided";
export type Role = "admin" | "instructor" | "user";
export type ContentType = "exercise" | "exam" | "project" | "lab";

export interface LearningPath {
  id: string;
  slug: string;
  domain: Domain;
  title: string;
  description: string;
  level: "intermediate" | "advanced";
}

export interface GuidedCourse {
  id: string;
  learningPathId: string;
  title: string;
  description: string;
  requiresPlan: "guided";
}

export interface Module {
  id: string;
  title: string;
  learningPathId: string;
  guidedCourseId?: string;
  lessonIds: string[];
}

export interface Lesson {
  id: string;
  moduleId: string;
  title: string;
  theory: string;
  videoUrl?: string;
  monitorIds: string[];
}

export interface TestCase {
  input: string;
  expectedOutput: string;
}

export interface ContentItem {
  id: string;
  type: ContentType;
  title: string;
  lessonId: string;
  statement: string;
  language: "c" | "cpp" | "rust" | "python";
  monitorIds: string[];
  testCases: TestCase[];
  xpReward: number;
}

export interface CourseProgress {
  userId: string;
  courseId: string;
  classIndex: number;
  pageIndex: number;
  viewMode: "page" | "exam";
  activityScores: Record<string, number>;
  completed: boolean;
  updatedAt: string;
}

export interface LiveParticipant {
  userId: string;
  name: string;
  username: string;
  avatarPreset: number;
  role: Role;
  micOn: boolean;
  camOn: boolean;
  shareOn: boolean;
  joinedAt: string;
  lastSeenAt: string;
}

export interface LiveMessage {
  id: string;
  roomId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface LiveRoomSnapshot {
  roomId: string;
  participants: LiveParticipant[];
  messages: LiveMessage[];
}
/** 403 returned when a trial learner requests subscriber-only material. */
export interface UpgradeRequiredResponse {
  error: string;
  code: "upgrade_required";
  redirect: "/billing";
}

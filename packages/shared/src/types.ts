export type Domain = "compilers" | "operating-systems" | "ai";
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

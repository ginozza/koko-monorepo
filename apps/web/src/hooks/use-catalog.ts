import { useEffect, useState } from "react";

export interface ContentItem {
  id: string;
  lessonId: string;
  type: "exercise" | "exam" | "lab" | "project";
  title: string;
  statement: string;
  language: string;
  xpReward: number;
  testCases?: Array<{
    input: string;
    expectedOutput: string;
  }>;
}

export interface Lesson {
  id: string;
  moduleId: string;
  title: string;
  summary: string;
  theory: string;
  videoUrl?: string;
  contentIds: string[];
}

export interface Module {
  id: string;
  title: string;
  order: number;
  lessonIds: string[];
}

export interface GuidedCourse {
  id: string;
  learningPathId: string;
  title: string;
  description: string;
  requiresPlan: "base" | "guiado";
  moduleIds: string[];
  available?: boolean;
}

export interface LearningPath {
  id: string;
  slug: string;
  domain: string;
  title: string;
  description: string;
  level: string;
  moduleIds: string[];
}

export function useCatalog() {
  const [guidedCourses, setGuidedCourses] = useState<GuidedCourse[]>([]);
  const [learningPaths, setLearningPaths] = useState<LearningPath[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCatalog = async () => {
      try {
        setLoading(true);
        const [coursesRes, pathsRes] = await Promise.all([
          fetch("/api/guided-courses"),
          fetch("/api/learning-paths"),
        ]);

        if (!coursesRes.ok || !pathsRes.ok) {
          throw new Error("Failed to fetch catalog");
        }

        const coursesData = await coursesRes.json();
        const pathsData = await pathsRes.json();

        const courses = Array.isArray(coursesData) ? coursesData : (coursesData?.items ?? []);
        const paths = Array.isArray(pathsData) ? pathsData : (pathsData?.items ?? []);

        setGuidedCourses(courses);
        setLearningPaths(paths);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
        setGuidedCourses([]);
        setLearningPaths([]);
      } finally {
        setLoading(false);
      }
    };

    fetchCatalog();
  }, []);

  const getGuidedCourse = async (id: string): Promise<GuidedCourse | null> => {
    try {
      const res = await fetch(`/api/guided-courses/${id}`);
      if (!res.ok) return null;
      return (await res.json()) as GuidedCourse;
    } catch {
      return null;
    }
  };

  const getLearningPath = async (id: string): Promise<LearningPath | null> => {
    try {
      const res = await fetch(`/api/learning-paths/${id}`);
      if (!res.ok) return null;
      return (await res.json()) as LearningPath;
    } catch {
      return null;
    }
  };

  const getModule = async (id: string): Promise<Module | null> => {
    try {
      const res = await fetch(`/api/modules/${id}`);
      if (!res.ok) return null;
      return (await res.json()) as Module;
    } catch {
      return null;
    }
  };

  const getLesson = async (id: string): Promise<Lesson | null> => {
    try {
      const res = await fetch(`/api/lessons/${id}`);
      if (!res.ok) return null;
      return (await res.json()) as Lesson;
    } catch {
      return null;
    }
  };

  const getContent = async (id: string): Promise<ContentItem | null> => {
    try {
      const res = await fetch(`/api/content/${id}`);
      if (!res.ok) return null;
      return (await res.json()) as ContentItem;
    } catch {
      return null;
    }
  };

  return {
    guidedCourses,
    learningPaths,
    loading,
    error,
    getGuidedCourse,
    getLearningPath,
    getModule,
    getLesson,
    getContent,
  };
}

import { useEffect, useState } from "react";

const API_URL = "/api";

export type BadgeClass = {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  criteriaUrl: string;
  issuerId: string;
  issuerName: string;
  issuerUrl: string;
  issuerEmail: string;
  courseId: string;
};

export type BadgeAssertion = {
  id: string;
  badgeClassId: string;
  userId: string;
  courseId: string;
  issuedOn: string;
  evidenceUrl: string;
  revoked: boolean;
  badgeClass?: BadgeClass;
  // Resolved from guided-courses catalog — populated automatically by useBadges
  courseTitle?: string;
  courseDescription?: string;
};

export function useBadges(username: string | undefined) {
  const [badges, setBadges] = useState<BadgeAssertion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!username) {
      setLoading(false);
      return;
    }

    const load = async () => {
      try {
        const res = await fetch(`${API_URL}/profiles/${username}/badges`, { credentials: "include" });
        const raw: BadgeAssertion[] = res.ok ? ((await res.json()) as BadgeAssertion[]) : [];

        // Resolve real course titles and descriptions for badges that store a guided course ID
        const courseIds = [...new Set(raw.map((b) => b.courseId).filter(Boolean))];
        const titleMap = new Map<string, string>();
        const descMap = new Map<string, string>();

        if (courseIds.length > 0) {
          const gcRes = await fetch(`${API_URL}/guided-courses`, { credentials: "include" }).catch(() => null);
          if (gcRes?.ok) {
            const gcData = (await gcRes.json()) as { items?: Array<{ id: string; title: string; description: string }> };
            (gcData.items || []).forEach((c) => {
              titleMap.set(c.id, c.title);
              descMap.set(c.id, c.description);
            });
          }
        }

        setBadges(
          raw.map((b) => ({
            ...b,
            courseTitle: (b.courseId && titleMap.get(b.courseId)) || undefined,
            courseDescription: (b.courseId && descMap.get(b.courseId)) || undefined,
          }))
        );
      } catch {
        setBadges([]);
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [username]);

  return { badges, loading };
}

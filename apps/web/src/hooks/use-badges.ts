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
  issuedOn: string;
  evidenceUrl: string;
  revoked: boolean;
  badgeClass?: BadgeClass;
};

export function useBadges(username: string | undefined) {
  const [badges, setBadges] = useState<BadgeAssertion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!username) {
      setLoading(false);
      return;
    }
    fetch(`${API_URL}/profiles/${username}/badges`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setBadges(Array.isArray(data) ? data : []))
      .catch(() => setBadges([]))
      .finally(() => setLoading(false));
  }, [username]);

  return { badges, loading };
}

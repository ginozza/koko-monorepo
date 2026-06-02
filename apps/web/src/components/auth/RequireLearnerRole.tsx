import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

const API_URL = "/api";

type RequireLearnerRoleProps = {
  children: JSX.Element;
  target: string;
  allowAdmin?: boolean;
  allowInstructor?: boolean;
};

const reportDeniedAccess = async (target: string, reason: string) => {
  try {
    await fetch(`${API_URL}/telemetry/access-attempts`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        target,
        outcome: "denied",
        source: "web_route_guard",
        reason,
      }),
    });
  } catch {
    // Silent telemetry failure.
  }
};

const RequireLearnerRole = ({
  children,
  target,
  allowAdmin = false,
  allowInstructor = false,
}: RequireLearnerRoleProps) => {
  const navigate = useNavigate();
  // Consume the auth state already fetched by AuthContext — no extra network request.
  const { user, loading } = useAuth();
  const redirecting = useRef(false);

  useEffect(() => {
    if (loading) return;

    if (!user) {
      redirecting.current = true;
      navigate("/login", { replace: true });
      return;
    }

    const role = user.role;

    if (role === "admin" && allowAdmin) return;
    if (role === "instructor" && allowInstructor) return;

    if (role === "admin" || role === "instructor") {
      void reportDeniedAccess(target, `monitor_blocked_from_learner_route:${role}`);
      redirecting.current = true;
      navigate(role === "admin" ? "/admin/dashboard" : "/monitor/dashboard", { replace: true });
      return;
    }

    return () => {
      redirecting.current = false;
    };
  }, [loading, user, allowAdmin, allowInstructor, navigate, target]);

  // While AuthContext is still resolving or a redirect is pending, render nothing visible.
  // AppLayout already shows a skeleton during the global loading phase, so the user
  // never sees a blank page — just the skeleton from AppLayout.
  if (loading || redirecting.current) {
    return null;
  }

  // Not authenticated and redirect hasn't fired yet (edge case guard).
  if (!user) {
    return null;
  }

  // Role blocked from this route (redirect effect not yet processed).
  const role = user.role;
  const isBlocked =
    (role === "admin" && !allowAdmin) ||
    (role === "instructor" && !allowInstructor);
  if (isBlocked) {
    return null;
  }

  return children;
};

export default RequireLearnerRole;

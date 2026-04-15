import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const API_URL = (import.meta.env.VITE_API_URL?.trim() || "http://localhost:8080").replace("://localhost:", `://${window.location.hostname}:`).replace("://127.0.0.1:", `://${window.location.hostname}:`);

type SessionUser = {
  role?: string;
};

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

const RequireLearnerRole = ({ children, target, allowAdmin = false, allowInstructor = false }: RequireLearnerRoleProps) => {
  const navigate = useNavigate();
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkRole = async () => {
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          navigate("/login", { replace: true });
          return;
        }

        const payload = (await response.json()) as SessionUser;
        const role = payload.role || "";

        if (role === "admin" && allowAdmin) {
          setAllowed(true);
          return;
        }

        if (role === "instructor" && allowInstructor) {
          setAllowed(true);
          return;
        }

        const isMonitorRole = role === "instructor" || role === "admin";

        if (isMonitorRole) {
          await reportDeniedAccess(target, `monitor_blocked_from_learner_route:${role}`);
          navigate(role === "admin" ? "/admin/dashboard" : "/monitor/dashboard", { replace: true });
          return;
        }

        setAllowed(true);
      } catch {
        navigate("/login", { replace: true });
      } finally {
        setLoading(false);
      }
    };

    void checkRole();
  }, [allowAdmin, allowInstructor, navigate, target]);

  if (loading) {
    return <div className="p-6 text-sm text-muted-foreground">Validando acceso...</div>;
  }

  if (!allowed) {
    return null;
  }

  return children;
};

export default RequireLearnerRole;

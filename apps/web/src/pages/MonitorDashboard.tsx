import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import Dashboard from "@/pages/Dashboard";

type SessionUser = {
  role?: string;
};

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

const reportDeniedAccess = async (reason: string) => {
  try {
    await fetch(`${API_URL}/telemetry/access-attempts`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        target: "/monitor/dashboard",
        outcome: "denied",
        source: "web_monitor_dashboard_guard",
        reason,
      }),
    });
  } catch {
    // Silent telemetry failure.
  }
};

const MonitorDashboard = () => {
  const navigate = useNavigate();
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkMonitorAccess = async () => {
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          navigate("/monitor/login", { replace: true });
          return;
        }

        const payload = (await response.json()) as SessionUser;
        const isMonitor = payload.role === "instructor" || payload.role === "admin";

        if (!isMonitor) {
          await reportDeniedAccess(`learner_blocked:${payload.role || "unknown"}`);
          navigate("/login", { replace: true });
          return;
        }

        setAllowed(true);
      } catch {
        navigate("/monitor/login", { replace: true });
      } finally {
        setLoading(false);
      }
    };

    void checkMonitorAccess();
  }, [navigate]);

  if (loading) {
    return <div className="p-6 text-sm text-muted-foreground">Validando acceso monitor...</div>;
  }

  if (!allowed) {
    return null;
  }

  return <Dashboard />;
};

export default MonitorDashboard;

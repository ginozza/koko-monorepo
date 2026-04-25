import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Skeleton } from "@/components/ui/skeleton";
import Dashboard from "@/pages/Dashboard";

type SessionUser = {
  role?: string;
};

const API_URL = "/api";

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
          navigate("/login", { replace: true });
          return;
        }

        const payload = (await response.json()) as SessionUser;
        const isMonitor = payload.role === "instructor" || payload.role === "admin";

        if (!isMonitor) {
          await reportDeniedAccess(`learner_blocked:${payload.role || "unknown"}`);
          navigate("/dashboard", { replace: true });
          return;
        }

        setAllowed(true);
      } catch {
        navigate("/login", { replace: true });
      } finally {
        setLoading(false);
      }
    };

    void checkMonitorAccess();
  }, [navigate]);

  if (loading) {
    return <MonitorDashboardSkeleton />;
  }

  if (!allowed) {
    return null;
  }

  return <Dashboard />;
};

const MonitorDashboardSkeleton = () => {
  return (
    <div className="min-h-screen bg-background">
      <div className="sticky top-0 z-40 border-b border-border/40 bg-background/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-8 rounded-lg" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <div className="hidden items-center gap-1 lg:flex">
            <Skeleton className="h-8 w-20 rounded-full" />
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>
      </div>

      <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-8">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-7">
            <Skeleton className="mb-4 h-7 w-48 rounded-md" />
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="rounded-xl bg-background/50 px-3 py-3">
                  <Skeleton className="mb-2 h-4 w-5/6 rounded-md" />
                  <Skeleton className="h-3 w-1/3 rounded-md" />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-5">
            <Skeleton className="mb-4 h-7 w-40 rounded-md" />
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="rounded-xl bg-background/50 p-3">
                  <Skeleton className="mb-2 h-4 w-3/4 rounded-md" />
                  <Skeleton className="h-3 w-1/2 rounded-md" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default MonitorDashboard;

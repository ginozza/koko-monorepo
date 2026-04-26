import { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import PlatformHeader from "./PlatformHeader";
import MonitorHeader from "./MonitorHeader";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";

export const AppLayout = ({ children }: { children: ReactNode }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  // Pages that handle their own headers or don't need the platform header
  const publicPages = [
    "/", 
    "/login", 
    "/register", 
    "/forgot-password", 
    "/reset-password", 
    "/billing", 
    "/pricing", 
    "/about", 
    "/privacy", 
    "/terms"
  ];
  const normalizedPath = location.pathname.endsWith("/") && location.pathname !== "/" 
    ? location.pathname.slice(0, -1) 
    : location.pathname;
    
  const isPublic = publicPages.includes(normalizedPath);

  if (loading && !isPublic) {
    return (
      <div className="min-h-screen bg-parchment">
        <div className="border-b border-border/40 bg-background/75 h-16" />
        <main className="container mx-auto p-8 max-w-6xl">
          <Skeleton className="h-10 w-64 mb-8" />
          <div className="grid gap-6">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        </main>
      </div>
    );
  }

  const shouldUseMonitorHeader = user?.role === "instructor";

  return (
    <div className="min-h-screen flex flex-col bg-parchment transition-colors duration-500">
      {!isPublic && (shouldUseMonitorHeader ? <MonitorHeader user={user} /> : <PlatformHeader user={user} />)}
      <main className="flex-1 animate-in fade-in duration-700">
        {children}
      </main>
    </div>
  );
};

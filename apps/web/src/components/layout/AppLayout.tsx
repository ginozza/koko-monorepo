import { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import PlatformHeader from "./PlatformHeader";
import MonitorHeader from "./MonitorHeader";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";

export const AppLayout = ({ children }: { children: ReactNode }) => {
  const { user, loading, error } = useAuth();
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
      <div className="min-h-screen flex flex-col bg-parchment transition-colors duration-500">
        {/* Sticky placeholder header matching the real header structure — prevents layout shift */}
        <div className="sticky top-0 z-40 bg-background/75 backdrop-blur-xl shadow-sm transition-shadow duration-300 h-16 flex items-center px-4 md:px-8">
          <div className="mx-auto flex w-full max-w-7xl items-center gap-2">
            <Skeleton className="h-8 w-8 rounded-lg" />
            <Skeleton className="h-6 w-16" />
          </div>
        </div>
        <main className="container mx-auto p-8 max-w-6xl">
          <Skeleton className="h-10 w-64 mb-8" />
          <div className="grid gap-6">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
          {/* Mostrar error si existe */}
          {error && (
            <div className="mt-8 p-4 bg-red-100 text-red-800 rounded">
              Error de autenticación: {error}
            </div>
          )}
        </main>
      </div>
    );
  }

  const shouldUseMonitorHeader = user?.role === "instructor";

  return (
    <div className="min-h-screen flex flex-col bg-parchment transition-colors duration-500">
      {!isPublic && (shouldUseMonitorHeader ? <MonitorHeader user={user} /> : <PlatformHeader user={user} />)}
      <main className="flex-1">
        {children}
      </main>
    </div>
  );
};

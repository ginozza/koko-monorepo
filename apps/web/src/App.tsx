import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "./contexts/AuthContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AppLayout } from "./components/layout/AppLayout";
import { AppErrorBoundary } from "./components/layout/AppErrorBoundary";
import RequireRole from "@/components/auth/RequireRole";
import { isBillingRequired } from "@/lib/billing";
import { ScrollToTop } from "./components/layout/ScrollToTop";
import { Skeleton } from "@/components/ui/skeleton";
import CourseWorkspaceErrorBoundary from "@/components/courses/CourseWorkspaceErrorBoundary";
import LiveMentoringErrorBoundary from "@/components/live/LiveMentoringErrorBoundary";

const Index = lazy(() => import("./pages/Index.tsx"));
const Login = lazy(() => import("./pages/Login.tsx"));
const Register = lazy(() => import("./pages/Register.tsx"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword.tsx"));
const ResetPassword = lazy(() => import("./pages/ResetPassword.tsx"));
const Billing = lazy(() => import("./pages/Billing.tsx"));
const Dashboard = lazy(() => import("./pages/Dashboard.tsx"));
const Community = lazy(() => import("./pages/Community.tsx"));
const CommunityPostPage = lazy(() => import("./pages/CommunityPost.tsx"));
const Courses = lazy(() => import("./pages/Courses.tsx"));
const CourseInfo = lazy(() => import("./pages/CourseInfo.tsx"));
const CourseWorkspace = lazy(() => import("./pages/CourseWorkspace.tsx"));
const LiveMentoring = lazy(() => import("./pages/LiveMentoring.tsx"));
const Profile = lazy(() => import("./pages/Profile.tsx"));
const PublicProfilePage = lazy(() => import("./pages/PublicProfile.tsx"));
const Rankings = lazy(() => import("./pages/Rankings.tsx"));
const Shop = lazy(() => import("./pages/Shop.tsx"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard.tsx"));
const MonitorDashboard = lazy(() => import("./pages/MonitorDashboard.tsx"));
const ContentManagement = lazy(() => import("./pages/ContentManagement.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));
const Terms = lazy(() => import("./pages/Terms.tsx"));
const Privacy = lazy(() => import("./pages/Privacy.tsx"));
const About = lazy(() => import("./pages/About.tsx"));
const Pricing = lazy(() => import("./pages/Pricing.tsx"));

const PageLoader = () => (
  <div className="flex items-center justify-center min-h-[60vh]">
    <Skeleton className="h-12 w-12 rounded-full" />
  </div>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const publicPaths = new Set([
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/billing",
  "/pricing",
  "/terms",
  "/privacy",
  "/about",
  "/monitor/login",
  "/courses",
]);

const isPublicPath = (pathname: string) => {
  if (publicPaths.has(pathname)) return true;
  if (/^\/courses\/[^/]+\/info$/.test(pathname)) return true;
  return false;
};

const RequireNoPendingBilling = ({ children }: { children: JSX.Element }) => {
  if (isBillingRequired()) {
    return <Navigate to="/billing" replace />;
  }
  return children;
};

const PublicRoutes = () => (
  <Suspense fallback={<PageLoader />}>
    <Routes>
      <Route
        path="/"
        element={<RequireNoPendingBilling><Index /></RequireNoPendingBilling>}
      />
      <Route path="/login" element={<Login />} />
      <Route path="/monitor/login" element={<Navigate to="/login" replace />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/billing" element={<Billing />} />
      <Route path="/pricing" element={<Pricing />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/about" element={<About />} />
      <Route path="/courses" element={<Courses />} />
      <Route path="/courses/:courseID/info" element={<CourseInfo />} />
    </Routes>
  </Suspense>
);

const PrivateRoutes = () => (
  <AppErrorBoundary>
    <AppLayout>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["user"]}><Dashboard /></RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/rankings"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["user"]}><Rankings /></RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/shop"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["user"]}><Shop /></RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/community"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["user", "admin", "instructor"]}>
                  <Community />
                </RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/community/posts/:postID"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["user", "admin", "instructor"]}>
                  <CommunityPostPage />
                </RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/profile"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["user", "admin", "instructor"]}>
                  <Profile />
                </RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/profiles/:username"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["user", "admin", "instructor"]}>
                  <PublicProfilePage />
                </RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/profiles/id/:userID"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["user", "admin", "instructor"]}>
                  <PublicProfilePage />
                </RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/courses"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["user", "admin"]}><Courses /></RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/courses/:courseID/info"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["user", "admin"]}>
                  <CourseInfo />
                </RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/courses/:courseID"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["user", "admin", "instructor"]}>
                  <CourseWorkspaceErrorBoundary>
                    <CourseWorkspace />
                  </CourseWorkspaceErrorBoundary>
                </RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/live/monitorias"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["user", "admin", "instructor"]}>
                  <LiveMentoringErrorBoundary>
                    <LiveMentoring />
                  </LiveMentoringErrorBoundary>
                </RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["admin"]}><AdminDashboard /></RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/monitor/dashboard"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["instructor", "admin"]}>
                  <MonitorDashboard />
                </RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/instructor/content"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["instructor", "admin"]}>
                  <ContentManagement />
                </RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </AppLayout>
  </AppErrorBoundary>
);

const RouteSwitch = () => {
  const { pathname } = useLocation();
  return isPublicPath(pathname) ? <PublicRoutes /> : <PrivateRoutes />;
};

const App = () => (
  <ThemeProvider>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <AuthProvider>
          <BrowserRouter>
            <ScrollToTop />
            <RouteSwitch />
          </BrowserRouter>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;

import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "./contexts/AuthContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AppLayout } from "./components/layout/AppLayout";
import { AppErrorBoundary } from "./components/layout/AppErrorBoundary";
import { SectionErrorBoundary } from "./components/layout/SectionErrorBoundary";
import RequireRole from "@/components/auth/RequireRole";
import { LegalAcceptanceGate } from "@/components/auth/LegalAcceptanceGate";
import { isBillingRequired } from "@/lib/billing";
import { ScrollToTop } from "./components/layout/ScrollToTop";
import { PlausibleAnalytics } from "./components/PlausibleAnalytics";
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
import { RequireLabPlan } from "@/components/UpgradePlanDialog";
const Community = lazy(() => import("./pages/Community.tsx"));
const CommunityPostPage = lazy(() => import("./pages/CommunityPost.tsx"));
const Courses = lazy(() => import("./pages/Courses.tsx"));
const BadgePage = lazy(() => import("./pages/BadgePage.tsx"));
const CourseInfo = lazy(() => import("./pages/CourseInfo.tsx"));
const CourseWorkspace = lazy(() => import("./pages/CourseWorkspace.tsx"));
const LiveMentoring = lazy(() => import("./pages/LiveMentoring.tsx"));
const LabCatalog = lazy(() => import("./pages/LabCatalog.tsx"));
const LabChallengePreview = lazy(() => import("./pages/LabChallengePreview.tsx"));
const LabWorkspace = lazy(() => import("./pages/LabWorkspace.tsx"));
const Profile = lazy(() => import("./pages/Profile.tsx"));
const PublicProfilePage = lazy(() => import("./pages/PublicProfile.tsx"));
const Rankings = lazy(() => import("./pages/Rankings.tsx"));
const Shop = lazy(() => import("./pages/Shop.tsx"));
const NewAdminDashboard = lazy(() => import("./pages/admin/AdminDashboard.tsx"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers.tsx"));
const AdminMonitors = lazy(() => import("./pages/admin/AdminMonitors.tsx"));
const AdminPayments = lazy(() => import("./pages/admin/AdminPayments.tsx"));
const AdminContent = lazy(() => import("./pages/admin/AdminContent.tsx"));
const AdminSystem = lazy(() => import("./pages/admin/AdminSystem.tsx"));
const AdminAnalytics = lazy(() => import("./pages/admin/AdminAnalytics.tsx"));
import { AdminPageLayout } from "./components/admin/AdminPageLayout";
const MonitorDashboard = lazy(() => import("./pages/MonitorDashboard.tsx"));
const ContentManagement = lazy(() => import("./pages/ContentManagement.tsx"));
const AdminMedia = lazy(() => import("./pages/AdminMedia.tsx").then(m => ({ default: m.AdminMedia })));
const CoursePreviewWorkspace = lazy(() => import("./pages/CoursePreviewWorkspace.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));
const Terms = lazy(() => import("./pages/Terms.tsx"));
const Privacy = lazy(() => import("./pages/Privacy.tsx"));
const About = lazy(() => import("./pages/About.tsx"));
const Vision = lazy(() => import("./pages/Vision.tsx"));
const Mission = lazy(() => import("./pages/Mission.tsx"));
const FAQ = lazy(() => import("./pages/FAQ.tsx"));
const Contact = lazy(() => import("./pages/Contact.tsx"));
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
  "/vision",
  "/mission",
  "/faq",
  "/contact",
  "/monitor/login",
  "/courses",
]);

const isPublicPath = (pathname: string) => {
  if (publicPaths.has(pathname)) return true;
  if (/^\/courses\/[^/]+\/info$/.test(pathname)) return true;
  if (/^\/badges\/[^/]+$/.test(pathname)) return true;
  return false;
};

const RequireNoPendingBilling = ({ children }: { children: JSX.Element }) => {
  if (isBillingRequired()) {
    return <Navigate to="/billing" replace />;
  }
  return children;
};

const PublicRoutes = () => (
  <AppErrorBoundary>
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
      <Route path="/billing" element={
        <SectionErrorBoundary name="Facturación" route="/billing">
          <Billing />
        </SectionErrorBoundary>
      } />
      <Route path="/pricing" element={<Pricing />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/about" element={<About />} />
      <Route path="/vision" element={<Vision />} />
      <Route path="/mission" element={<Mission />} />
      <Route path="/faq" element={<FAQ />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/courses" element={<Courses />} />
      <Route path="/badges/:assertionId" element={<BadgePage />} />
      <Route path="/courses/:courseID/info" element={<CourseInfo />} />
    </Routes>
  </Suspense>
  </AppErrorBoundary>
);

const PrivateRoutes = () => (
  <AppErrorBoundary>
    <AppLayout>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route
            path="/lab/preview/:id"
            element={<RequireRole roles={["user"]}><RequireLabPlan><LabChallengePreview /></RequireLabPlan></RequireRole>}
          />
          <Route
            path="/lab/workspace/:id"
            element={<RequireRole roles={["user"]}><RequireLabPlan><LabWorkspace /></RequireLabPlan></RequireRole>}
          />
          <Route
            path="/lab"
            element={<RequireRole roles={["user"]}><RequireLabPlan><LabCatalog /></RequireLabPlan></RequireRole>}
          />
          <Route
            path="/dashboard"
            element={<RequireRole roles={["user"]}><Dashboard /></RequireRole>}
          />
          <Route
            path="/rankings"
            element={<RequireRole roles={["user"]}><Rankings /></RequireRole>}
          />
          <Route
            path="/shop"
            element={<RequireRole roles={["user"]}><Shop /></RequireRole>}
          />
          <Route
            path="/community"
            element={
              <RequireRole roles={["user", "admin", "instructor"]}>
                <SectionErrorBoundary name="Comunidad" route="/community">
                  <Community />
                </SectionErrorBoundary>
              </RequireRole>
            }
          />
          <Route
            path="/community/posts/:postID"
            element={
              <RequireRole roles={["user", "admin", "instructor"]}>
                <SectionErrorBoundary name="Hilo de comunidad" route="/community/posts/:postID">
                  <CommunityPostPage />
                </SectionErrorBoundary>
              </RequireRole>
            }
          />
          <Route
            path="/profile"
            element={
              <RequireRole roles={["user", "admin", "instructor"]}>
                <Profile />
              </RequireRole>
            }
          />
          <Route
            path="/profiles/:username"
            element={
              <RequireRole roles={["user", "admin", "instructor"]}>
                <PublicProfilePage />
              </RequireRole>
            }
          />
          <Route
            path="/profiles/id/:userID"
            element={
              <RequireRole roles={["user", "admin", "instructor"]}>
                <PublicProfilePage />
              </RequireRole>
            }
          />

          {/* Premium: requiere suscripción activa */}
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
            path="/admin"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["admin"]}><AdminPageLayout /></RequireRole>
              </RequireNoPendingBilling>
            }
          >
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<NewAdminDashboard />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="monitors" element={<AdminMonitors />} />
            <Route path="payments" element={<AdminPayments />} />
            <Route path="content" element={<AdminContent />} />
            <Route path="system" element={<AdminSystem />} />
            <Route path="analytics" element={<AdminAnalytics />} />
          </Route>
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
            path="/instructor/media"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["instructor", "admin"]}>
                  <SectionErrorBoundary name="Gestión de Medios" route="/instructor/media">
                    <AdminMedia />
                  </SectionErrorBoundary>
                </RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/instructor/content"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["instructor", "admin"]}>
                  <SectionErrorBoundary name="Gestión de contenido" route="/instructor/content">
                    <ContentManagement />
                  </SectionErrorBoundary>
                </RequireRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/instructor/content/preview/:courseId"
            element={
              <RequireNoPendingBilling>
                <RequireRole roles={["instructor", "admin"]}>
                  <CoursePreviewWorkspace />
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
  <HelmetProvider>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AuthProvider>
            <BrowserRouter>
            <Sonner />
            <ScrollToTop />
            <PlausibleAnalytics />
            <LegalAcceptanceGate />
            <RouteSwitch />
          </BrowserRouter>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
  </HelmetProvider>
);

export default App;

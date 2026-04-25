import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "./contexts/AuthContext";
import { AppLayout } from "./components/layout/AppLayout";
import Index from "./pages/Index.tsx";
import Login from "./pages/Login.tsx";
import Register from "./pages/Register.tsx";
import ForgotPassword from "./pages/ForgotPassword.tsx";
import ResetPassword from "./pages/ResetPassword.tsx";
import Billing from "./pages/Billing.tsx";
import Dashboard from "./pages/Dashboard.tsx";
import Community from "./pages/Community.tsx";
import CommunityPostPage from "./pages/CommunityPost.tsx";
import Courses from "./pages/Courses.tsx";
import CourseInfo from "./pages/CourseInfo.tsx";
import CourseWorkspace from "./pages/CourseWorkspace.tsx";
import CourseWorkspaceErrorBoundary from "@/components/courses/CourseWorkspaceErrorBoundary";
import LiveMentoring from "./pages/LiveMentoring.tsx";
import LiveMentoringErrorBoundary from "@/components/live/LiveMentoringErrorBoundary";
import Profile from "./pages/Profile.tsx";
import PublicProfilePage from "./pages/PublicProfile.tsx";
import Rankings from "./pages/Rankings.tsx";
import Shop from "./pages/Shop.tsx";
import AdminDashboard from "./pages/AdminDashboard.tsx";
import MonitorDashboard from "./pages/MonitorDashboard.tsx";
import NotFound from "./pages/NotFound.tsx";
import ContentManagement from "./pages/ContentManagement.tsx";
import { isBillingRequired } from "@/lib/billing";
import RequireLearnerRole from "@/components/auth/RequireLearnerRole";
import Terms from "./pages/Terms.tsx";
import Privacy from "./pages/Privacy.tsx";
import About from "./pages/About.tsx";
import Pricing from "./pages/Pricing.tsx";
import { ScrollToTop } from "./components/layout/ScrollToTop";

const queryClient = new QueryClient();

const RequireNoPendingBilling = ({ children }: { children: JSX.Element }) => {
  if (isBillingRequired()) {
    return <Navigate to="/billing" replace />;
  }
  return children;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AuthProvider>
        <BrowserRouter>
          <ScrollToTop />
          <AppLayout>
            <Routes>
          <Route path="/" element={<RequireNoPendingBilling><Index /></RequireNoPendingBilling>} />
          <Route
            path="/dashboard"
            element={
              <RequireNoPendingBilling>
                <RequireLearnerRole target="/dashboard">
                  <Dashboard />
                </RequireLearnerRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/community"
            element={
              <RequireNoPendingBilling>
                <RequireLearnerRole target="/community" allowAdmin>
                  <Community />
                </RequireLearnerRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/community/posts/:postID"
            element={
              <RequireNoPendingBilling>
                <RequireLearnerRole target="/community/posts/:postID" allowAdmin>
                  <CommunityPostPage />
                </RequireLearnerRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/courses"
            element={
              <RequireNoPendingBilling>
                <RequireLearnerRole target="/courses" allowAdmin>
                  <Courses />
                </RequireLearnerRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/courses/:courseID/info"
            element={
              <RequireNoPendingBilling>
                <RequireLearnerRole target="/courses/:courseID/info" allowAdmin>
                  <CourseInfo />
                </RequireLearnerRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/courses/:courseID"
            element={
              <RequireNoPendingBilling>
                <RequireLearnerRole target="/courses/:courseID" allowAdmin>
                  <CourseWorkspaceErrorBoundary>
                    <CourseWorkspace />
                  </CourseWorkspaceErrorBoundary>
                </RequireLearnerRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/rankings"
            element={
              <RequireNoPendingBilling>
                <RequireLearnerRole target="/rankings">
                  <Rankings />
                </RequireLearnerRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/shop"
            element={
              <RequireNoPendingBilling>
                <RequireLearnerRole target="/shop">
                  <Shop />
                </RequireLearnerRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/live/monitorias"
            element={
              <RequireNoPendingBilling>
                <LiveMentoringErrorBoundary>
                  <LiveMentoring />
                </LiveMentoringErrorBoundary>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/profile"
            element={
              <RequireNoPendingBilling>
                <RequireLearnerRole target="/profile" allowAdmin allowInstructor>
                  <Profile />
                </RequireLearnerRole>
              </RequireNoPendingBilling>
            }
          />
          <Route path="/admin/dashboard" element={<RequireNoPendingBilling><AdminDashboard /></RequireNoPendingBilling>} />
          <Route
            path="/profiles/:username"
            element={
              <RequireNoPendingBilling>
                <RequireLearnerRole target="/profiles/:username" allowAdmin>
                  <PublicProfilePage />
                </RequireLearnerRole>
              </RequireNoPendingBilling>
            }
          />
          <Route
            path="/profiles/id/:userID"
            element={
              <RequireNoPendingBilling>
                <RequireLearnerRole target="/profiles/id/:userID" allowAdmin>
                  <PublicProfilePage />
                </RequireLearnerRole>
              </RequireNoPendingBilling>
            }
          />
          <Route path="/login" element={<Login />} />
          <Route path="/monitor/login" element={<Navigate to="/login" replace />} />
          <Route path="/monitor/dashboard" element={<RequireNoPendingBilling><MonitorDashboard /></RequireNoPendingBilling>} />
          <Route path="/register" element={<Register />} />
          <Route path="/instructor/content" element={<RequireNoPendingBilling><ContentManagement /></RequireNoPendingBilling>} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/billing" element={<Billing />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/about" element={<About />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
            </Routes>
          </AppLayout>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;

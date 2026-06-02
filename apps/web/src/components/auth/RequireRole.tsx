import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, type User } from "@/contexts/AuthContext";

type RequireRoleProps = {
  children: JSX.Element;
  /** Roles that are permitted to view this route. */
  roles: Array<User["role"]>;
  /**
   * Where to redirect users whose role does not match.
   * Defaults to their natural dashboard.
   */
  fallback?: string;
};

const resolveFallback = (role?: User["role"]): string => {
  if (role === "admin") return "/admin/dashboard";
  if (role === "instructor") return "/monitor/dashboard";
  return "/dashboard";
};

/**
 * Route guard that consumes the already-resolved AuthContext — no extra network
 * request. Place this around any route element that requires a specific role.
 */
const RequireRole = ({ children, roles, fallback }: RequireRoleProps) => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const redirecting = useRef(false);

  useEffect(() => {
    if (loading) return;

    if (!user) {
      redirecting.current = true;
      navigate("/login", { replace: true });
      return;
    }

    if (!roles.includes(user.role)) {
      redirecting.current = true;
      navigate(fallback ?? resolveFallback(user.role), { replace: true });
    }

    return () => {
      redirecting.current = false;
    };
  }, [loading, user, roles, fallback, navigate]);

  if (loading || redirecting.current) return null;
  if (!user) return null;
  if (!roles.includes(user.role)) return null;

  return children;
};

export default RequireRole;

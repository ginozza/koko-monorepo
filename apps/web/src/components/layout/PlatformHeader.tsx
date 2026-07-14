import { useMemo } from "react";
import { Link, NavLink } from "react-router-dom";
import { Compass, Layers3, ShieldCheck, ShoppingBag, Terminal, Trophy, Video, Moon, Sun } from "lucide-react";
import ProfileButton from "@/components/profile/ProfileButton";
import { cn } from "@/lib/utils";
import { useTheme } from "@/contexts/ThemeContext";

type HeaderUser = {
  username?: string;
  role?: string;
  avatarPreset?: number;
  equippedIcon?: string;
  equippedFrame?: string;
};

const learnerNavItems = [
  { to: "/dashboard", label: "Inicio", icon: Compass },
  { to: "/courses", label: "Rutas", icon: Layers3 },
  { to: "/community", label: "Comunidad", icon: Terminal },
  { to: "/rankings", label: "Rankings", icon: Trophy },
  { to: "/shop", label: "Tienda", icon: ShoppingBag },
  { to: "/live/monitorias", label: "Monitorias", icon: Video },
] as const;

const instructorNavItems = [
  { to: "/monitor/dashboard", label: "Inicio", icon: Compass },
  { to: "/live/monitorias", label: "Monitorias", icon: Video },
] as const;

const adminNavItems = [
  { to: "/courses", label: "Rutas", icon: Layers3 },
  { to: "/community", label: "Comunidad", icon: Terminal },
  { to: "/live/monitorias", label: "Monitorías", icon: Video },
  { to: "/admin/dashboard", label: "Admin", icon: ShieldCheck },
] as const;

const PlatformHeader = ({ user }: { user?: HeaderUser | null }) => {
  const isAnonymous = !user?.username;
  const { theme, toggleTheme } = useTheme();
  const navItems = useMemo(() => {
    if (isAnonymous) {
      return [{ to: "/courses", label: "Rutas", icon: Layers3 }] as const;
    }
    if (user?.role === "admin") {
      return adminNavItems;
    }
    if (user?.role === "instructor") {
      return instructorNavItems;
    }
    return learnerNavItems;
  }, [isAnonymous, user?.role]);

  return (
    <header className="sticky top-0 z-40 bg-background shadow-sm transition-shadow duration-300">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 md:px-8">
        <Link to="/" className="group flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
            >
              <path d="M12 2a7.5 7.5 0 0 0-7.5 7.5v11.8l2.2-1.8 2.8 2.2 3-2.2 3 2.2 2.8-2.2 2.2 1.8V9.5A7.5 7.5 0 0 0 12 2z"/>
              <circle cx="9.5" cy="10.5" r="2.5" fill="currentColor"/>
              <circle cx="14.5" cy="10.5" r="2.5" fill="currentColor"/>
              <path d="M12 10.5h1"/>
              <path d="M7 10.5l-2.5-2"/>
              <path d="M17 10.5l2.5-2"/>
            </svg>
          </div>
          <span className="text-xl font-bold tracking-tight text-foreground">
            koko
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                  )
                }
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            id="theme-toggle"
            onClick={toggleTheme}
            className="inline-flex items-center justify-center h-8 w-8 rounded-full text-muted-foreground hover:bg-muted/70 hover:text-foreground transition"
            aria-label={theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          {isAnonymous ? (
            <>
              <ButtonLink to="/login" label="Iniciar sesión" />
              <ButtonLink to="/register" label="Registrarse" primary />
            </>
          ) : (
            <ProfileButton
              role={user?.role}
              username={user?.username}
              avatarPreset={user?.avatarPreset}
              equippedIcon={user?.equippedIcon}
              equippedFrame={user?.equippedFrame}
              variant="ghost"
              className="border border-transparent bg-transparent text-muted-foreground hover:border-primary/40 hover:bg-primary/15 hover:text-primary"
            />
          )}
        </div>
      </div>
    </header>
  );
};

const ButtonLink = ({ to, label, primary = false }: { to: string; label: string; primary?: boolean }) => (
  <Link
    to={to}
    className={cn(
      "inline-flex items-center rounded-full px-3 py-1.5 text-xs font-semibold transition",
      primary ? "bg-primary text-primary-foreground hover:opacity-90" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
    )}
  >
    {label}
  </Link>
);

export default PlatformHeader;

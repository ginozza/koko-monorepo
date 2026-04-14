import { useMemo } from "react";
import { Link, NavLink } from "react-router-dom";
import { Compass, Layers3, ShieldCheck, ShoppingBag, Terminal, Trophy, Video } from "lucide-react";
import ProfileButton from "@/components/profile/ProfileButton";
import { cn } from "@/lib/utils";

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
  { to: "/shop", label: "Tienda XP", icon: ShoppingBag },
  { to: "/live/monitorias", label: "Monitorias", icon: Video },
] as const;

const instructorNavItems = [
  { to: "/dashboard", label: "Inicio", icon: Compass },
  { to: "/courses", label: "Rutas", icon: Layers3 },
  { to: "/community", label: "Comunidad", icon: Terminal },
  { to: "/live/monitorias", label: "Monitorias", icon: Video },
] as const;

const adminNavItems = [
  { to: "/dashboard", label: "Inicio", icon: Compass },
  { to: "/courses", label: "Rutas", icon: Layers3 },
  { to: "/community", label: "Comunidad", icon: Terminal },
  { to: "/live/monitorias", label: "Monitorias", icon: Video },
  { to: "/admin/dashboard", label: "Admin", icon: ShieldCheck },
] as const;

const PlatformHeader = ({ user }: { user?: HeaderUser | null }) => {
  const navItems = useMemo(() => {
    if (user?.role === "admin") {
      return adminNavItems;
    }
    if (user?.role === "instructor") {
      return instructorNavItems;
    }
    return learnerNavItems;
  }, [user?.role]);

  return (
    <header className="sticky top-0 z-40 border-b border-border/40 bg-background/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 md:px-8">
        <Link to="/" className="group flex items-center gap-2">
          <span className="rounded-lg border border-primary/40 bg-primary/15 p-1.5 text-primary transition group-hover:scale-105">
            <Terminal className="h-4 w-4" />
          </span>
          <span className="text-sm font-bold tracking-[0.2em] text-foreground md:text-base">
            BAJO<span className="text-primary">NIVEL</span>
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

        <ProfileButton
          username={user?.username}
          avatarPreset={user?.avatarPreset}
          equippedIcon={user?.equippedIcon}
          equippedFrame={user?.equippedFrame}
          variant="ghost"
          className="border border-transparent bg-transparent text-muted-foreground hover:border-primary/40 hover:bg-primary/15 hover:text-primary"
        />
      </div>
    </header>
  );
};

export default PlatformHeader;

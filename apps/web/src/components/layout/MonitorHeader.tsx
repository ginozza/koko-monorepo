import { Link, NavLink } from "react-router-dom";
import { BookMarked, Home, ShieldCheck, Terminal, Video } from "lucide-react";

import ProfileButton from "@/components/profile/ProfileButton";
import { cn } from "@/lib/utils";

type HeaderUser = {
  username?: string;
  role?: string;
  avatarPreset?: number;
  equippedIcon?: string;
  equippedFrame?: string;
};

const monitorNavItems = [
  { to: "/monitor/dashboard", label: "Inicio", icon: Home },
  { to: "/live/monitorias", label: "Monitorias", icon: Video },
  { to: "/instructor/content", label: "Contenido", icon: BookMarked },
] as const;

const adminExtraNavItems = [
  { to: "/admin/dashboard", label: "Admin", icon: ShieldCheck },
] as const;

const MonitorHeader = ({ user }: { user?: HeaderUser | null }) => {
  const navItems = user?.role === "admin"
    ? [...monitorNavItems, ...adminExtraNavItems]
    : monitorNavItems;

  return (
    <header className="sticky top-0 z-40 border-b border-border/40 bg-background/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 md:px-8">
        <Link to="/monitor/dashboard" className="group flex items-center gap-2">
          <Terminal className="h-6 w-6 text-primary" />
          <span className="text-lg font-bold tracking-tight text-foreground">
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
                className={({ isActive }) => cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition",
                  isActive
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <ProfileButton
          role={user?.role}
          username={user?.username}
          avatarPreset={user?.avatarPreset}
          equippedIcon={user?.equippedIcon}
          equippedFrame={user?.equippedFrame}
          variant="ghost"
          className="border border-transparent bg-transparent text-muted-foreground hover:border-muted-foreground/40 hover:bg-muted/30 hover:text-foreground"
        />
      </div>
    </header>
  );
};

export default MonitorHeader;

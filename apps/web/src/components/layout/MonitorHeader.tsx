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
          <span className="rounded-lg border border-muted-foreground/40 bg-muted/20 p-1.5 text-muted-foreground transition group-hover:scale-105 group-hover:text-foreground">
            <Terminal className="h-4 w-4" />
          </span>
          <span className="text-sm font-bold tracking-[0.2em] text-foreground md:text-base">
            BAJO<span className="text-muted-foreground">NIVEL</span>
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

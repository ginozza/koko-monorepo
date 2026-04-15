import { Link } from "react-router-dom";
import { UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import ProfileAvatar from "@/components/profile/ProfileAvatar";
import { cn } from "@/lib/utils";

type ProfileButtonProps = {
  role?: string;
  username?: string;
  avatarPreset?: number;
  equippedIcon?: string;
  equippedFrame?: string;
  variant?: "default" | "outline" | "secondary" | "ghost";
  className?: string;
};

const ProfileButton = ({ role, username, avatarPreset, equippedIcon, equippedFrame, variant = "outline", className }: ProfileButtonProps) => {
  const label = username?.trim() ? `@${username.trim()}` : "Perfil";
  const destination = "/profile";

  return (
    <Button asChild variant={variant} className={cn("gap-2", className)}>
      <Link to={destination} aria-label="Abrir perfil">
        <ProfileAvatar avatarPreset={avatarPreset} iconItemID={equippedIcon} frameItemID={equippedFrame} className="h-5 w-5" />
        <span className="hidden sm:inline">{label}</span>
        <UserRound className="h-4 w-4 sm:hidden" />
      </Link>
    </Button>
  );
};

export default ProfileButton;

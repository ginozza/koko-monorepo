import { cn } from "@/lib/utils";
import { getCosmeticVisual, getIconAvatarPreset } from "@/lib/cosmetics";
import RetroAvatar from "@/components/profile/RetroAvatar";

type ProfileAvatarProps = {
  avatarPreset?: number;
  iconItemID?: string;
  frameItemID?: string;
  className?: string;
  thickFrame?: boolean;
};

const ProfileAvatar = ({ avatarPreset, iconItemID, frameItemID, className, thickFrame = false }: ProfileAvatarProps) => {
  const iconVisual = getCosmeticVisual("icon", iconItemID);
  const frameVisual = frameItemID ? getCosmeticVisual("frame", frameItemID) : undefined;
  const iconAvatarPreset = getIconAvatarPreset(iconItemID);
  const Icon = iconVisual.icon;
  const borderThicknessClass = frameVisual && thickFrame ? "border-[4px]" : "border-2";

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center overflow-hidden rounded-md p-0.5",
        borderThicknessClass,
        frameVisual ? frameVisual.ringClass : "border-border/40",
        className,
      )}
    >
      <span
        className={cn(
          "flex h-full w-full items-center justify-center rounded-sm",
          iconVisual.surfaceClass,
        )}
      >
        {iconItemID && iconAvatarPreset !== undefined ? (
          <RetroAvatar avatarPreset={iconAvatarPreset} className="h-full w-full rounded-sm" />
        ) : iconItemID ? (
          <Icon className={cn("h-1/2 w-1/2", iconVisual.iconClass)} />
        ) : (
          <RetroAvatar avatarPreset={avatarPreset} className="h-full w-full rounded-sm" />
        )}
      </span>
    </span>
  );
};

export default ProfileAvatar;
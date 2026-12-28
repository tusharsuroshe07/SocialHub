import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  username: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const sizeClasses: Record<NonNullable<UserAvatarProps["size"]>, string> = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-14 text-base",
  xl: "size-20 md:size-36 text-2xl md:text-4xl",
};

export function UserAvatar({
  src,
  name,
  username,
  size = "md",
  className,
}: UserAvatarProps) {
  const fallback = (name?.trim()?.[0] ?? username[0] ?? "U").toUpperCase();

  return (
    <Avatar className={cn(sizeClasses[size], "border border-border", className)}>
      {src ? <AvatarImage src={src} alt={`@${username}`} className="object-cover" /> : null}
      <AvatarFallback className="font-semibold">{fallback}</AvatarFallback>
    </Avatar>
  );
}

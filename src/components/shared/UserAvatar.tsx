"use client";

import * as React from "react";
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
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const fallback = (name?.trim()?.[0] ?? username[0] ?? "U").toUpperCase();
  const showImage = Boolean(src) && src !== failedSrc;

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted font-semibold text-muted-foreground select-none",
        sizeClasses[size],
        className
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src!}
          alt={`@${username}`}
          onError={() => setFailedSrc(src!)}
          className="size-full object-cover"
        />
      ) : (
        <span>{fallback}</span>
      )}
    </div>
  );
}

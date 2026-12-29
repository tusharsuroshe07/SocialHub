import { cn } from "@/lib/utils";

interface BrandLogoProps {
  variant?: "full" | "compact";
  hideTextOnTablet?: boolean;
  className?: string;
}

/**
 * Reusable Social Hub brand component:
 * - `full`: displays the complete logo image (used on /login and /register)
 * - `compact`: rounded square icon + matching gradient wordmark (sidebar & mobile header)
 */
export function BrandLogo({
  variant = "compact",
  hideTextOnTablet = false,
  className,
}: BrandLogoProps) {
  if (variant === "full") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src="/social-hub-logo.png"
        alt="Social Hub"
        className={cn(
          "mx-auto h-36 w-auto rounded-2xl border border-white/10 shadow-lg",
          className
        )}
      />
    );
  }

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/social-hub-icon.png"
        alt="Social Hub"
        className="size-8 shrink-0 rounded-lg border border-white/10 object-cover"
      />
      <span
        className={cn(
          "text-xl font-bold tracking-tight whitespace-nowrap",
          hideTextOnTablet && "hidden lg:inline"
        )}
      >
        Social{" "}
        <span className="bg-gradient-to-r from-violet-500 via-fuchsia-500 to-orange-400 bg-clip-text text-transparent">
          Hub
        </span>
      </span>
    </span>
  );
}

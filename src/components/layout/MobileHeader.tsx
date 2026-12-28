import Link from "next/link";
import { Camera, Search } from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

export function MobileHeader() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur md:hidden">
      <Link href="/" className="flex items-center gap-2 text-foreground">
        <Camera className="size-6" />
        <span className="text-xl font-bold tracking-tight">Social Hub</span>
      </Link>

      <div className="flex items-center gap-1">
        <Link
          href="/search"
          aria-label="Search users"
          className="inline-flex size-9 items-center justify-center rounded-lg hover:bg-muted"
        >
          <Search className="size-5" />
        </Link>
        <ThemeToggle />
      </div>
    </header>
  );
}

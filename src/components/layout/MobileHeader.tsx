import Link from "next/link";
import { Search } from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { BrandLogo } from "@/components/shared/BrandLogo";

export function MobileHeader() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur md:hidden">
      <Link href="/" className="text-foreground" aria-label="Social Hub home">
        <BrandLogo variant="compact" />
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

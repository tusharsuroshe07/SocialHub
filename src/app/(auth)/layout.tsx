import { ShootingStars } from "@/components/auth/ShootingStars";
import { BrandLogo } from "@/components/shared/BrandLogo";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-muted/30 px-4 py-10">
      <ShootingStars />
      <div className="relative z-10 w-full max-w-sm space-y-6">
        <div className="space-y-3 text-center">
          <BrandLogo variant="full" />
          <p className="text-sm text-muted-foreground">
            Lets Connect People - Your world, your people, your moments
          </p>
        </div>
        {children}
      </div>
      <footer className="relative z-10 pt-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Social Hub. All rights reserved.
      </footer>
    </div>
  );
}

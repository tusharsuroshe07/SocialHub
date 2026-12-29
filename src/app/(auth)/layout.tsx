import { BrandLogo } from "@/components/shared/BrandLogo";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-10">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-3 text-center">
          <BrandLogo variant="full" />
          <p className="text-sm text-muted-foreground">
            Photos and videos from people you follow.
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}

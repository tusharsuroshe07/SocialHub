import { AppSidebar } from "@/components/layout/AppSidebar";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { MobileHeader } from "@/components/layout/MobileHeader";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await requireUser();

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar username={user.username} />
      <MobileHeader />
      <main className="min-h-screen pb-16 md:pl-[72px] md:pb-0 lg:pl-[244px]">
        <div className="mx-auto w-full max-w-5xl px-4 py-6 md:px-8 md:py-8">
          {children}
        </div>
      </main>
      <MobileBottomNav username={user.username} />
    </div>
  );
}

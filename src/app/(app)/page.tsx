import { Camera, Compass, Database, ShieldCheck, Upload } from "lucide-react";
import { SuggestedRail } from "@/components/layout/SuggestedRail";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";

export default async function HomePage() {
  const viewer = await requireUser();

  const milestones = [
    { label: "Milestone 1", detail: "Next.js App Router, Tailwind v4, shadcn/ui, Instagram shell", done: true, icon: Camera },
    { label: "Milestone 2", detail: "Neon PostgreSQL, Prisma schema, migrations, Docker Compose", done: true, icon: Database },
    { label: "Milestone 3", detail: "Zod validation, Vitest, Auth.js sign-up/login & proxy", done: true, icon: ShieldCheck },
    { label: "Milestone 4", detail: "Cloudinary avatars, Instagram profiles, search & follows", done: true, icon: Upload },
    { label: "Milestone 5–6", detail: "Visual posts, Explore grid, likes, Saved tab & Dockerfile", done: false, icon: Compass },
  ];

  return (
    <div className="flex justify-center gap-12">
      <section className="w-full max-w-[470px] space-y-6">
        <Card className="overflow-hidden">
          <CardHeader className="space-y-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Welcome, @{viewer.username}</CardTitle>
              <Badge variant="secondary">Milestone 4</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Profiles, Cloudinary avatars, Search, and Follows are live. Your
              visual Following feed arrives in Milestone 5.
            </p>
          </CardHeader>
          <CardContent className="space-y-3 border-t border-border pt-4">
            {milestones.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-start gap-3 text-sm"
                >
                  <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <div className="flex-1">
                    <span className="font-medium text-foreground">
                      {item.label}
                    </span>
                    <p className="text-xs text-muted-foreground">
                      {item.detail}
                    </p>
                  </div>
                  <Badge variant={item.done ? "default" : "outline"}>
                    {item.done ? "Done" : "Next"}
                  </Badge>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </section>

      <SuggestedRail viewerId={viewer.id} />
    </div>
  );
}

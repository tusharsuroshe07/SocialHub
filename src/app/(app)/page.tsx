import { Camera, Compass, Database, ShieldCheck, Upload } from "lucide-react";
import { SuggestedRail } from "@/components/layout/SuggestedRail";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function HomePage() {
  const milestones = [
    { label: "Milestone 1", detail: "Next.js App Router, Tailwind v4, shadcn/ui, Instagram shell", done: true, icon: Camera },
    { label: "Milestone 2", detail: "Neon PostgreSQL, Prisma schema, migrations, Docker Compose", done: false, icon: Database },
    { label: "Milestone 3", detail: "Zod validation, Auth.js sign-up/login & route protection", done: false, icon: ShieldCheck },
    { label: "Milestone 4–5", detail: "Cloudinary uploads, profiles, visual feed & 3-column Explore", done: false, icon: Upload },
    { label: "Milestone 6", detail: "Optimistic likes, Saved tab, comments & production Dockerfile", done: false, icon: Compass },
  ];

  return (
    <div className="flex justify-center gap-12">
      <section className="w-full max-w-[470px] space-y-6">
        <Card className="overflow-hidden">
          <CardHeader className="space-y-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Pulse is ready to build</CardTitle>
              <Badge variant="secondary">Milestone 1</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              The responsive Instagram-style shell, route groups, and light/dark
              theme are live. Your visual Following feed will replace this card
              in Milestone 5.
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

      <SuggestedRail />
    </div>
  );
}

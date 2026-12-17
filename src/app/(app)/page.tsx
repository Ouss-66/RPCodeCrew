import { Suspense } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CheckSquare,
  FileText,
  Flame,
  MessageSquareText,
  Plus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateNL } from "@/lib/utils";

async function DashboardOverview() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [{ data: profile }, { data: assignments }, { data: exams }, { data: studyBlocks }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, current_streak, daily_study_hours")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("assignments")
        .select("id, title, deadline, priority, status")
        .eq("user_id", user.id)
        .neq("status", "done")
        .order("deadline", { ascending: true })
        .limit(5),
      supabase
        .from("exams")
        .select("id, title, exam_date, difficulty")
        .eq("user_id", user.id)
        .gte("exam_date", new Date().toISOString())
        .order("exam_date", { ascending: true })
        .limit(4),
      supabase
        .from("study_blocks")
        .select("id, title, start_time, end_time, status")
        .eq("user_id", user.id)
        .gte("start_time", new Date(new Date().setHours(0, 0, 0, 0)).toISOString())
        .lte("start_time", new Date(new Date().setHours(23, 59, 59, 999)).toISOString())
        .order("start_time", { ascending: true }),
    ]);

  const greetingName =
    profile?.full_name?.split(" ")[0] ||
    user.email?.split("@")[0] ||
    "Student";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Hoi {greetingName}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Hier is jouw overzicht voor vandaag. Klaar voor een productieve sessie?
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/assignments">
            <Button size="sm" className="gap-1.5">
              <Plus className="h-4 w-4" />
              Opdracht
            </Button>
          </Link>
          <Link href="/chat">
            <Button size="sm" variant="outline" className="gap-1.5">
              <MessageSquareText className="h-4 w-4" />
              Vraag aan AI
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Openstaande opdrachten</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {assignments?.length ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              href="/assignments"
              className="text-xs font-medium text-primary hover:underline"
            >
              Bekijk alle opdrachten →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Komende toetsen</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {exams?.length ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              href="/planning"
              className="text-xs font-medium text-primary hover:underline"
            >
              Plan studietijd →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Blokken vandaag</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {studyBlocks?.length ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              href="/planning"
              className="text-xs font-medium text-primary hover:underline"
            >
              Open kalender →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Studiestreak</CardDescription>
            <CardTitle className="text-2xl tabular-nums flex items-center gap-2">
              <Flame className="h-5 w-5 text-amber-500" />
              {profile?.current_streak ?? 0} dagen
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Doel: {profile?.daily_study_hours ?? 2.5} uur per dag
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-primary" />
              Eerstvolgende opdrachten
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!assignments || assignments.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Je hebt nog geen openstaande opdrachten. Voeg er een toe via Opdrachten.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {assignments.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between rounded-lg border border-border p-3 text-sm"
                  >
                    <span className="font-medium truncate">{item.title}</span>
                    <span className="text-xs text-muted-foreground shrink-0 ml-2">
                      {formatDateNL(item.deadline)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-primary" />
              Snelle acties
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Link
              href="/summaries"
              className="flex items-center gap-3 rounded-xl border border-border p-3.5 hover:bg-muted/60 transition-colors"
            >
              <FileText className="h-5 w-5 text-primary shrink-0" />
              <div>
                <p className="text-sm font-medium">Lesstof samenvatten</p>
                <p className="text-xs text-muted-foreground">PDF, DOCX of tekst</p>
              </div>
            </Link>
            <Link
              href="/planning"
              className="flex items-center gap-3 rounded-xl border border-border p-3.5 hover:bg-muted/60 transition-colors"
            >
              <CalendarDays className="h-5 w-5 text-primary shrink-0" />
              <div>
                <p className="text-sm font-medium">Slimme planning</p>
                <p className="text-xs text-muted-foreground">Verdeel je studiewerk</p>
              </div>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        </div>
      }
    >
      <DashboardOverview />
    </Suspense>
  );
}

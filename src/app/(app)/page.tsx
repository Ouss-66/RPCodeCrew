import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { Skeleton } from "@/components/ui/skeleton";

async function DashboardOverview() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const [
    { data: profile },
    { data: assignments },
    { data: exams },
    { data: studyBlocks },
    { data: subjects },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, current_streak, daily_study_hours")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("assignments")
      .select("*, subject:subjects(*)")
      .eq("user_id", user.id)
      .order("deadline", { ascending: true }),
    supabase
      .from("exams")
      .select("*, subject:subjects(*)")
      .eq("user_id", user.id)
      .gte("exam_date", new Date().toISOString())
      .order("exam_date", { ascending: true })
      .limit(8),
    supabase
      .from("study_blocks")
      .select("*, subject:subjects(*)")
      .eq("user_id", user.id)
      .gte("start_time", startOfDay.toISOString())
      .lte("start_time", endOfDay.toISOString())
      .order("start_time", { ascending: true }),
    supabase
      .from("subjects")
      .select("*")
      .eq("user_id", user.id)
      .order("name", { ascending: true }),
  ]);

  const greetingName =
    profile?.full_name?.split(" ")[0] ||
    user.email?.split("@")[0] ||
    "Student";

  return (
    <DashboardClient
      greetingName={greetingName}
      currentStreak={profile?.current_streak ?? 0}
      dailyStudyHours={Number(profile?.daily_study_hours ?? 2.5)}
      initialAssignments={assignments ?? []}
      initialExams={exams ?? []}
      initialStudyBlocks={studyBlocks ?? []}
      subjects={subjects ?? []}
    />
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
          <Skeleton className="h-72 w-full" />
        </div>
      }
    >
      <DashboardOverview />
    </Suspense>
  );
}

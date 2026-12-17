import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { PlanningClient } from "@/components/planning/planning-client";
import { Skeleton } from "@/components/ui/skeleton";

async function PlanningLoader() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [subjects, assignments, exams, blocks, profile] = await Promise.all([
    supabase.from("subjects").select("*").eq("user_id", user.id).order("name"),
    supabase.from("assignments").select("*, subject:subjects(*)").eq("user_id", user.id).neq("status", "done").order("deadline"),
    supabase.from("exams").select("*, subject:subjects(*)").eq("user_id", user.id).order("exam_date"),
    supabase.from("study_blocks").select("*, subject:subjects(*)").eq("user_id", user.id).order("start_time"),
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
  ]);

  return (
    <PlanningClient
      subjects={subjects.data ?? []}
      assignments={assignments.data ?? []}
      exams={exams.data ?? []}
      initialBlocks={blocks.data ?? []}
      dailyStudyHours={profile.data?.daily_study_hours ?? 2.5}
    />
  );
}

export default function PlanningPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[75vh] w-full" />}>
      <PlanningLoader />
    </Suspense>
  );
}

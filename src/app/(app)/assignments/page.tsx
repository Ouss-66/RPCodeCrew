import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { AssignmentsClient } from "@/components/assignments/assignments-client";
import { Skeleton } from "@/components/ui/skeleton";

async function AssignmentsLoader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [{ data: assignments }, { data: subjects }] = await Promise.all([
    supabase
      .from("assignments")
      .select("*, subject:subjects(*)")
      .eq("user_id", user.id)
      .order("deadline", { ascending: true }),
    supabase
      .from("subjects")
      .select("*")
      .eq("user_id", user.id)
      .order("name", { ascending: true }),
  ]);

  return (
    <AssignmentsClient
      initialAssignments={assignments ?? []}
      initialSubjects={subjects ?? []}
    />
  );
}

export default function AssignmentsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <AssignmentsLoader />
    </Suspense>
  );
}

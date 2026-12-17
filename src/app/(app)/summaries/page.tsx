import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { SummariesClient } from "@/components/summaries/summaries-client";
import { Skeleton } from "@/components/ui/skeleton";

async function SummariesLoader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [
    { data: summaries },
    { data: flashcards },
    { data: materials },
    { data: subjects },
  ] = await Promise.all([
    supabase
      .from("summaries")
      .select("*, subject:subjects(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("flashcards")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("materials")
      .select("*, subject:subjects(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("subjects")
      .select("*")
      .eq("user_id", user.id)
      .order("name", { ascending: true }),
  ]);

  return (
    <SummariesClient
      initialSummaries={summaries ?? []}
      initialFlashcards={flashcards ?? []}
      initialMaterials={materials ?? []}
      subjects={subjects ?? []}
    />
  );
}

export default function SummariesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[75vh] w-full" />}>
      <SummariesLoader />
    </Suspense>
  );
}

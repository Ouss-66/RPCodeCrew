import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function ProgressPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [assignmentsResult, blocksResult, profileResult] = await Promise.all([
    supabase
      .from("assignments")
      .select("status")
      .eq("user_id", user.id),
    supabase
      .from("study_blocks")
      .select("status,start_time,end_time")
      .eq("user_id", user.id),
    supabase
      .from("profiles")
      .select("current_streak,longest_streak,daily_study_hours")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const assignments = assignmentsResult.data ?? [];
  const blocks = blocksResult.data ?? [];
  const completedAssignments = assignments.filter((item) => item.status === "done").length;
  const completedBlocks = blocks.filter((item) => item.status === "completed");
  const missedBlocks = blocks.filter((item) => item.status === "missed").length;
  const studyMinutes = completedBlocks.reduce((total, block) => {
    const minutes =
      (new Date(block.end_time).getTime() - new Date(block.start_time).getTime()) /
      60000;
    return total + (Number.isFinite(minutes) && minutes > 0 ? minutes : 0);
  }, 0);
  const completionRate = assignments.length
    ? Math.round((completedAssignments / assignments.length) * 100)
    : 0;
  const blockCompletionRate = blocks.length
    ? Math.round((completedBlocks.length / blocks.length) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Voortgang</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Overzicht van je opdrachten, studieblokken en leergewone.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Afgeronde opdrachten", `${completedAssignments} / ${assignments.length}`],
          ["Afgeronde studieblokken", String(completedBlocks.length)],
          ["Studietijd", `${Math.floor(studyMinutes / 60)}u ${Math.round(studyMinutes % 60)}m`],
          ["Huidige streak", `${profileResult.data?.current_streak ?? 0} dagen`],
        ].map(([title, value]) => (
          <Card key={title}>
            <CardHeader className="pb-2">
              <CardDescription>{title}</CardDescription>
              <CardTitle className="text-2xl">{value}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Opdrachtvoltooiing</CardTitle>
            <CardDescription>{completionRate}% van je opdrachten is afgerond.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-3 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${completionRate}%` }} />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Studieplanning</CardTitle>
            <CardDescription>
              {blockCompletionRate}% afgerond · {missedBlocks} gemist
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-3 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${blockCompletionRate}%` }} />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Streak</CardTitle>
          <CardDescription>
            Langste streak: {profileResult.data?.longest_streak ?? 0} dagen · dagelijkse doelstelling: {profileResult.data?.daily_study_hours ?? 0} uur
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}

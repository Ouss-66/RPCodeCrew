import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const [
    profile,
    subjects,
    assignments,
    exams,
    studyBlocks,
    materials,
    summaries,
    flashcards,
    chats,
    messages,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("subjects").select("*").eq("user_id", user.id),
    supabase.from("assignments").select("*").eq("user_id", user.id),
    supabase.from("exams").select("*").eq("user_id", user.id),
    supabase.from("study_blocks").select("*").eq("user_id", user.id),
    supabase.from("materials").select("*").eq("user_id", user.id),
    supabase.from("summaries").select("*").eq("user_id", user.id),
    supabase.from("flashcards").select("*").eq("user_id", user.id),
    supabase.from("chats").select("*").eq("user_id", user.id),
    supabase.from("messages").select("*").eq("user_id", user.id),
  ]);

  const payload = {
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email },
    profile: profile.data,
    subjects: subjects.data ?? [],
    assignments: assignments.data ?? [],
    exams: exams.data ?? [],
    study_blocks: studyBlocks.data ?? [],
    materials: materials.data ?? [],
    summaries: summaries.data ?? [],
    flashcards: flashcards.data ?? [],
    chats: chats.data ?? [],
    messages: messages.data ?? [],
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="ai-studymate-export.json"`,
    },
  });
}

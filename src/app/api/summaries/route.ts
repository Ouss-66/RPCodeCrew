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

  const [{ data: summaries, error: sumErr }, { data: flashcards }] =
    await Promise.all([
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
    ]);

  if (sumErr) {
    return NextResponse.json(
      { error: "Kon samenvattingen niet ophalen." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    summaries: summaries ?? [],
    flashcards: flashcards ?? [],
  });
}

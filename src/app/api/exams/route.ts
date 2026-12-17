import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { examSchema } from "@/lib/validations/study";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("exams")
    .select("*, subject:subjects(*)")
    .eq("user_id", user.id)
    .order("exam_date", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "Kon toetsen niet ophalen." },
      { status: 500 }
    );
  }

  return NextResponse.json({ exams: data ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = examSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ongeldige invoer." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("exams")
    .insert({
      user_id: user.id,
      subject_id: parsed.data.subject_id ?? null,
      title: parsed.data.title,
      exam_date: parsed.data.exam_date,
      difficulty: parsed.data.difficulty,
      notes: parsed.data.notes,
    })
    .select("*, subject:subjects(*)")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Kon toets niet opslaan." },
      { status: 500 }
    );
  }

  return NextResponse.json({ exam: data }, { status: 201 });
}

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { assignmentSchema } from "@/lib/validations/study";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("assignments")
    .select("*, subject:subjects(*)")
    .eq("user_id", user.id)
    .order("deadline", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "Kon opdrachten niet ophalen." },
      { status: 500 }
    );
  }

  return NextResponse.json({ assignments: data ?? [] });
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
  const parsed = assignmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ongeldige invoer." },
      { status: 400 }
    );
  }

  const isDone = parsed.data.status === "done";

  const { data, error } = await supabase
    .from("assignments")
    .insert({
      user_id: user.id,
      subject_id: parsed.data.subject_id ?? null,
      title: parsed.data.title,
      description: parsed.data.description,
      deadline: parsed.data.deadline,
      priority: parsed.data.priority,
      estimated_minutes: parsed.data.estimated_minutes,
      status: parsed.data.status,
      completed_at: isDone ? new Date().toISOString() : null,
    })
    .select("*, subject:subjects(*)")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Kon opdracht niet opslaan." },
      { status: 500 }
    );
  }

  return NextResponse.json({ assignment: data }, { status: 201 });
}

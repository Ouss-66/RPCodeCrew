import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { subjectSchema } from "@/lib/validations/study";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("subjects")
    .select("*")
    .eq("user_id", user.id)
    .order("name", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "Kon vakken niet ophalen." },
      { status: 500 }
    );
  }

  return NextResponse.json({ subjects: data ?? [] });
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
  const parsed = subjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ongeldige invoer." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("subjects")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      color: parsed.data.color,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Kon vak niet opslaan." },
      { status: 500 }
    );
  }

  return NextResponse.json({ subject: data }, { status: 201 });
}

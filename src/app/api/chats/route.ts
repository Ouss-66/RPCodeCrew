import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { chatCreateSchema } from "@/lib/validations/ai";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("chats")
    .select("*, subject:subjects(*)")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: "Kon gesprekken niet ophalen." },
      { status: 500 }
    );
  }

  return NextResponse.json({ chats: data ?? [] });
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
  const parsed = chatCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ongeldige invoer." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("chats")
    .insert({
      user_id: user.id,
      subject_id: parsed.data.subject_id ?? null,
      title: parsed.data.title,
      mode: parsed.data.mode,
      selected_material_ids: parsed.data.selected_material_ids,
    })
    .select("*, subject:subjects(*)")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Kon gesprek niet aanmaken." },
      { status: 500 }
    );
  }

  return NextResponse.json({ chat: data }, { status: 201 });
}

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { examUpdateSchema } from "@/lib/validations/study";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Ongeldig toets-ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = examUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ongeldige invoer." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("exams")
    .update(parsed.data)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*, subject:subjects(*)")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Kon toets niet bijwerken." },
      { status: 404 }
    );
  }

  return NextResponse.json({ exam: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Ongeldig toets-ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const { error } = await supabase
    .from("exams")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json(
      { error: "Kon toets niet verwijderen." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

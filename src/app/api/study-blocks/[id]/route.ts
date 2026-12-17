import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { studyBlockUpdateSchema } from "@/lib/validations/study";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = studyBlockUpdateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Ongeldige invoer." }, { status: 400 });

  const { data, error } = await supabase
    .from("study_blocks")
    .update(parsed.data)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*, subject:subjects(*)")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ block: data });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  const { error } = await supabase.from("study_blocks").delete().eq("id", id).eq("user_id", user.id);
  if (error) return NextResponse.json({ error: "Kon blok niet verwijderen." }, { status: 400 });
  return NextResponse.json({ success: true });
}

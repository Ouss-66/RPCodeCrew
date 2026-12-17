import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { studyBlockCreateSchema } from "@/lib/validations/study";

const bulkSchema = z.object({ blocks: z.array(studyBlockCreateSchema).min(1).max(100) });

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  const { data, error } = await supabase
    .from("study_blocks")
    .select("*, subject:subjects(*)")
    .eq("user_id", user.id)
    .order("start_time", { ascending: true });
  if (error) return NextResponse.json({ error: "Kon planning niet laden." }, { status: 500 });
  return NextResponse.json({ blocks: data ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = bulkSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Ongeldige invoer." }, { status: 400 });

  const { data, error } = await supabase
    .from("study_blocks")
    .insert(parsed.data.blocks.map((block) => ({ ...block, user_id: user.id })))
    .select("*, subject:subjects(*)");
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ blocks: data ?? [] }, { status: 201 });
}

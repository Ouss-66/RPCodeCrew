import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { flashcardUpdateSchema } from "@/lib/validations/summaries";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Ongeldig ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = flashcardUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Ongeldige invoer" }, { status: 400 });
  }

  const { data: existing } = await supabase
    .from("flashcards")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });
  }

  const updateData: { mastered?: boolean; review_count?: number } = {};
  if (parsed.data.mastered !== undefined) {
    updateData.mastered = parsed.data.mastered;
  }
  if (parsed.data.increment_review) {
    updateData.review_count = existing.review_count + 1;
  }

  const { data, error } = await supabase
    .from("flashcards")
    .update(updateData)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Kon flashcard niet bijwerken." },
      { status: 500 }
    );
  }

  return NextResponse.json({ flashcard: data });
}

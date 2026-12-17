import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Ongeldig materiaal-ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const { data: material } = await supabase
    .from("materials")
    .select("id, storage_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!material) {
    return NextResponse.json(
      { error: "Lesmateriaal niet gevonden." },
      { status: 404 }
    );
  }

  if (material.storage_path) {
    await supabase.storage.from("materials").remove([material.storage_path]);
  }

  const { error } = await supabase
    .from("materials")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json(
      { error: "Kon lesmateriaal niet verwijderen." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { assignmentUpdateSchema } from "@/lib/validations/study";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Ongeldig opdracht-ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = assignmentUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ongeldige invoer." },
      { status: 400 }
    );
  }

  const updatePayload: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.status !== undefined) {
    updatePayload.completed_at =
      parsed.data.status === "done" ? new Date().toISOString() : null;
  }

  const { data, error } = await supabase
    .from("assignments")
    .update(updatePayload)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*, subject:subjects(*)")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Kon opdracht niet bijwerken." },
      { status: 404 }
    );
  }

  return NextResponse.json({ assignment: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Ongeldig opdracht-ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const { error } = await supabase
    .from("assignments")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json(
      { error: "Kon opdracht niet verwijderen." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

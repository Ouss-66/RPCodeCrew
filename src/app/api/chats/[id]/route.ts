import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { chatUpdateSchema } from "@/lib/validations/ai";
import { z } from "zod";

const uuidSchema = z.string().uuid();

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Ongeldig gesprek-ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const { data: chat } = await supabase
    .from("chats")
    .select("*, subject:subjects(*)")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!chat) {
    return NextResponse.json(
      { error: "Gesprek niet gevonden." },
      { status: 404 }
    );
  }

  const { data: messages, error } = await supabase
    .from("messages")
    .select("*")
    .eq("chat_id", id)
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "Kon berichten niet ophalen." },
      { status: 500 }
    );
  }

  return NextResponse.json({ chat, messages: messages ?? [] });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Ongeldig gesprek-ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = chatUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ongeldige invoer." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("chats")
    .update(parsed.data)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*, subject:subjects(*)")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Kon gesprek niet bijwerken." },
      { status: 404 }
    );
  }

  return NextResponse.json({ chat: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Ongeldig gesprek-ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const { error } = await supabase
    .from("chats")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json(
      { error: "Kon gesprek niet verwijderen." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

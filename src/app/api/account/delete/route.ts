import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function DELETE() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  try {
    const admin = createAdminClient();

    // Remove all files inside user's private materials folder in Storage
    const { data: materials } = await admin
      .from("materials")
      .select("storage_path")
      .eq("user_id", user.id)
      .not("storage_path", "is", null);

    const paths = (materials ?? [])
      .map((m) => m.storage_path)
      .filter((p): p is string => Boolean(p));

    if (paths.length > 0) {
      await admin.storage.from("materials").remove(paths);
    }

    // Delete auth user (cascades all DB records via FK ON DELETE CASCADE)
    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) {
      return NextResponse.json(
        { error: "Kon account niet verwijderen." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Account deletion failed:", err);
    return NextResponse.json(
      { error: "Serverconfiguratie ontbreekt voor accountverwijdering." },
      { status: 500 }
    );
  }
}

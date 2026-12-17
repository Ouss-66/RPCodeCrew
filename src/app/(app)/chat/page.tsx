import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { ChatClient } from "@/components/chat/chat-client";
import { Skeleton } from "@/components/ui/skeleton";

async function ChatLoader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [{ data: chats }, { data: subjects }, { data: materials }] =
    await Promise.all([
      supabase
        .from("chats")
        .select("*, subject:subjects(*)")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false }),
      supabase
        .from("subjects")
        .select("*")
        .eq("user_id", user.id)
        .order("name", { ascending: true }),
      supabase
        .from("materials")
        .select("*, subject:subjects(*)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

  return (
    <ChatClient
      initialChats={chats ?? []}
      initialSubjects={subjects ?? []}
      initialMaterials={materials ?? []}
    />
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[75vh] w-full" />}>
      <ChatLoader />
    </Suspense>
  );
}

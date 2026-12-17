import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { chatSendSchema } from "@/lib/validations/ai";
import { checkAiRateLimit } from "@/lib/ai/rate-limit";
import {
  generateWithFallback,
  getGeminiClient,
  getModelCandidates,
} from "@/lib/ai/gemini";
import {
  PROMPT_INJECTION_SYSTEM_RULE,
  wrapUntrustedMaterial,
} from "@/lib/ai/prompt-guard";
import type { ChatMode } from "@/types/database";

const MODE_INSTRUCTIONS: Record<ChatMode, string> = {
  normal:
    "Geef een duidelijke, gestructureerde en motiverende uitleg afgestemd op een scholier of student.",
  simple:
    "MODUS 'LEG SIMPEL UIT': Leg het concept uit in heel eenvoudige, alledaagse taal met korte zinnen en een herkenbaar voorbeeld zonder onnodig jargon.",
  example:
    "MODUS 'GEEF EEN VOORBEELD': Leg de theorie kort uit en werk daarna één of twee concrete, stapsgewijze voorbeelden of oefenopgaven volledig uit.",
  quiz:
    "MODUS 'OVERHOOR MIJ': Toets de kennis van de student actief. Als de student een antwoord geeft, geef dan eerst eerlijke, opbouwende feedback en stel daarna één nieuwe vervolgvraag. Als de student om een overhoring vraagt, stel dan één duidelijke vraag tegelijk en wacht op het antwoord.",
};

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const limit = await checkAiRateLimit(user.id, "/api/chat", 20);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Je hebt even te veel AI-berichten gestuurd. Wacht ${limit.retryAfterSeconds} seconden en probeer opnieuw.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = chatSendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ongeldige invoer." },
      { status: 400 }
    );
  }

  const { chatId, message, mode: requestedMode, selected_material_ids } =
    parsed.data;

  // Verify ownership of chat
  const { data: chat } = await supabase
    .from("chats")
    .select("*, subject:subjects(name)")
    .eq("id", chatId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!chat) {
    return NextResponse.json(
      { error: "Gesprek niet gevonden." },
      { status: 404 }
    );
  }

  const activeMode: ChatMode = requestedMode ?? chat.mode ?? "normal";
  const activeMaterialIds: string[] =
    selected_material_ids ?? chat.selected_material_ids ?? [];

  if (requestedMode || selected_material_ids) {
    await supabase
      .from("chats")
      .update({
        mode: activeMode,
        selected_material_ids: activeMaterialIds,
      })
      .eq("id", chatId)
      .eq("user_id", user.id);
  }

  // Keep enough recent context for coherent follow-up questions.
  const { data: history } = await supabase
    .from("messages")
    .select("role, content")
    .eq("chat_id", chatId)
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(40);

  // Load selected study materials
  let materialContext = "";
  if (activeMaterialIds.length > 0) {
    const { data: mats } = await supabase
      .from("materials")
      .select("id, title, extracted_text")
      .eq("user_id", user.id)
      .in("id", activeMaterialIds);

    if (mats && mats.length > 0) {
      materialContext = wrapUntrustedMaterial(
        mats.map((m) => ({ title: m.title, text: m.extracted_text || "(Geen tekst geëxtraheerd)" }))
      );
    }
  }

  // Save user message first
  const { error: insertUserError } = await supabase.from("messages").insert({
    user_id: user.id,
    chat_id: chatId,
    role: "user",
    content: message,
  });

  if (insertUserError) {
    return NextResponse.json(
      { error: "Kon bericht niet opslaan." },
      { status: 500 }
    );
  }

  // Auto-rename chat on first user message if still default
  if ((history?.length ?? 0) === 0 && chat.title === "Nieuw gesprek") {
    const autoTitle = message.slice(0, 60).trim();
    if (autoTitle) {
      await supabase
        .from("chats")
        .update({ title: autoTitle })
        .eq("id", chatId)
        .eq("user_id", user.id);
    }
  }

  const subjectName =
    chat.subject && typeof chat.subject === "object" && "name" in chat.subject
      ? String(chat.subject.name)
      : "Algemeen";

  const systemInstruction = `
Je bent AI StudyMate, een geduldige, deskundige Nederlandstalige studietutor.
Vak van dit gesprek: ${subjectName}.
${MODE_INSTRUCTIONS[activeMode]}

${PROMPT_INJECTION_SYSTEM_RULE}

WERKWIJZE:
- Beantwoord de werkelijke vraag direct; plaats alleen noodzakelijke context.
- Leg eerst het kernidee uit, geef daarna een kort voorbeeld en een controlevraag wanneer dat helpt.
- Maak aannames zichtbaar in plaats van ze als feit te presenteren.
- Geef geen lange inleidingen, herhalingen of irrelevante opties.
- Vraag maximaal één gerichte vervolgvraag als essentiële informatie ontbreekt.

REGELS VOOR BRONNEN EN EERLIJKHEID:
${
  materialContext
    ? `- De student heeft eigen lesmateriaal geselecteerd als context. Baseer je antwoord primair op dit geselecteerde lesmateriaal.\n- ALS het gevraagde antwoord of onderwerp NIET in het geselecteerde lesmateriaal staat, zeg dat dan eerlijk en letterlijk aan het begin van je antwoord ("Dit staat niet in het geselecteerde lesmateriaal.") en verzin geen feiten die zogenaamd uit het materiaal komen.`
    : `- Er is geen specifiek lesmateriaal geselecteerd. Help de student duidelijk op basis van betrouwbare schoolkennis. Zeg het eerlijk als iets onzeker is.`
}

OPMAAK:
- Gebruik heldere Markdown (kopjes, lijstjes, tabellen indien nuttig).
- Gebruik voor codeblokken altijd een taalaanduiding (bijv. \`\`\`python).
- Gebruik voor wiskundige of natuurkundige formules LaTeX: inline \`$...$\` of blok \`$$...$$\`.
`.trim();

  const geminiHistory = (history ?? []).map((msg) => ({
    role: msg.role === "assistant" ? ("model" as const) : ("user" as const),
    parts: [{ text: msg.content }],
  }));

  const currentUserPrompt = materialContext
    ? `${materialContext}\n\nVraag van de student:\n${message}`
    : message;

  const contents = [
    ...geminiHistory,
    { role: "user" as const, parts: [{ text: currentUserPrompt }] },
  ];

  const ai = getGeminiClient();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let fullText = "";
      try {
        const responseStream = await generateWithFallback(
          getModelCandidates(),
          (model) =>
            ai.models.generateContentStream({
              model,
              contents,
              config: {
                systemInstruction,
                temperature: activeMode === "quiz" ? 0.5 : 0.4,
                maxOutputTokens: 4096,
                ...(model.includes("2.5")
                  ? { thinkingConfig: { thinkingBudget: 0 } }
                  : {}),
              },
            })
        );

        for await (const chunk of responseStream) {
          const piece = chunk.text ?? "";
          if (piece) {
            fullText += piece;
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ text: piece })}\n\n`)
            );
          }
        }

        if (!fullText.trim()) {
          fullText =
            "Ik kon helaas geen antwoord genereren. Probeer je vraag anders te formuleren.";
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ text: fullText })}\n\n`)
          );
        }

        await supabase.from("messages").insert({
          user_id: user.id,
          chat_id: chatId,
          role: "assistant",
          content: fullText,
        });

        await supabase
          .from("chats")
          .update({ updated_at: new Date().toISOString() })
          .eq("id", chatId)
          .eq("user_id", user.id);

        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`)
        );
      } catch (err) {
        console.error("Chat streaming error:", err);
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              error:
                "De AI-service is tijdelijk niet bereikbaar. Probeer het over een moment opnieuw.",
            })}\n\n`
          )
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

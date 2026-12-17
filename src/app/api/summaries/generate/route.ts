import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import {
  flashcardArraySchema,
  summaryGenerateSchema,
} from "@/lib/validations/summaries";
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
import type { SummaryFormat } from "@/types/database";

const FORMAT_PROMPTS: Record<SummaryFormat, string> = {
  short:
    "Maak een korte, krachtige samenvatting (max ~250 woorden) met alleen de belangrijkste kernbegrippen en verbanden in heldere Markdown.",
  detailed:
    "Maak een uitgebreide, logisch gestructureerde samenvatting met duidelijke kopjes (##), definities, uitleg, voorbeelden uit de tekst en eventuele formules in LaTeX ($...$ / $$...$$).",
  bullets:
    "Maak een overzichtelijke samenvatting in duidelijke bulletpoints, gegroepeerd per thema met vetgedrukte kernwoorden.",
  flashcards:
    "Genereer heldere studievraag-en-antwoord flashcards op basis van de lesstof.",
};

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const limit = await checkAiRateLimit(user.id, "/api/summaries/generate", 15);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Even rustig aan: wacht ${limit.retryAfterSeconds} seconden voordat je een nieuwe samenvatting maakt.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = summaryGenerateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ongeldige invoer." },
      { status: 400 }
    );
  }

  const { material_id, pasted_text, title, subject_id, format, flashcard_count } =
    parsed.data;

  let sourceTitle = title || "Samenvatting";
  let sourceText = pasted_text || "";
  let resolvedSubjectId = subject_id ?? null;
  let resolvedMaterialId: string | null = material_id ?? null;

  if (material_id) {
    const { data: mat } = await supabase
      .from("materials")
      .select("*")
      .eq("id", material_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!mat) {
      return NextResponse.json(
        { error: "Lesmateriaal niet gevonden." },
        { status: 404 }
      );
    }

    sourceTitle = title || mat.title;
    sourceText = mat.extracted_text;
    resolvedSubjectId = subject_id !== undefined ? subject_id : mat.subject_id;
  } else if (pasted_text) {
    // Save pasted text as a material so it can be referenced later too
    const { data: newMat } = await supabase
      .from("materials")
      .insert({
        user_id: user.id,
        subject_id: resolvedSubjectId,
        title: sourceTitle,
        source_type: "pasted",
        mime_type: "text/plain",
        file_size_bytes: Buffer.byteLength(pasted_text, "utf8"),
        extracted_text: pasted_text,
      })
      .select("id")
      .single();

    if (newMat) {
      resolvedMaterialId = newMat.id;
    }
  }

  if (!sourceText || sourceText.trim().length < 15) {
    return NextResponse.json(
      {
        error:
          "Er kon te weinig tekst uit dit materiaal worden gehaald om samen te vatten.",
      },
      { status: 400 }
    );
  }

  const wrapped = wrapUntrustedMaterial([
    { title: sourceTitle, text: sourceText },
  ]);

  const ai = getGeminiClient();

  try {
    if (format === "flashcards") {
      const response = await generateWithFallback(getModelCandidates(), (model) =>
        ai.models.generateContent({
          model,
          contents: `${wrapped}\n\nMaak precies ${flashcard_count} effectieve Nederlandse flashcards (vraag & beknopt, duidelijk antwoord) over bovenstaande lesstof.`,
          config: {
            systemInstruction: `${PROMPT_INJECTION_SYSTEM_RULE}\nGebruik alleen informatie die in het aangeleverde lesmateriaal staat.`,
            temperature: 0.3,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                cards: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      question: { type: Type.STRING },
                      answer: { type: Type.STRING },
                    },
                    required: ["question", "answer"],
                  },
                },
              },
              required: ["cards"],
            },
          },
        })
      );

      const rawJson = JSON.parse(response.text || "{}");
      const validatedCards = flashcardArraySchema.safeParse(rawJson);
      if (!validatedCards.success) {
        throw new Error("AI gaf ongeldig flashcard-formaat terug.");
      }

      const markdownPreview = validatedCards.data.cards
        .map((c, idx) => `**${idx + 1}. ${c.question}**\n${c.answer}`)
        .join("\n\n");

      const { data: summary, error: sumErr } = await supabase
        .from("summaries")
        .insert({
          user_id: user.id,
          subject_id: resolvedSubjectId,
          material_id: resolvedMaterialId,
          title: `${sourceTitle} (Flashcards)`,
          format: "flashcards",
          content_markdown: markdownPreview,
        })
        .select("*, subject:subjects(*)")
        .single();

      if (sumErr || !summary) {
        throw new Error("Kon samenvatting niet opslaan.");
      }

      const { data: insertedCards, error: cardsErr } = await supabase
        .from("flashcards")
        .insert(
          validatedCards.data.cards.map((c) => ({
            user_id: user.id,
            summary_id: summary.id,
            question: c.question,
            answer: c.answer,
          }))
        )
        .select("*");

      if (cardsErr) {
        throw new Error("Kon flashcards niet opslaan.");
      }

      return NextResponse.json(
        { summary, flashcards: insertedCards ?? [] },
        { status: 201 }
      );
    }

    // Textual summary formats: short | detailed | bullets
    const response = await generateWithFallback(getModelCandidates(), (model) =>
      ai.models.generateContent({
        model,
        contents: `${wrapped}\n\nOpdracht: ${FORMAT_PROMPTS[format]}`,
        config: {
          systemInstruction: `${PROMPT_INJECTION_SYSTEM_RULE}\nSchrijf in helder, studentvriendelijk Nederlands. Gebruik uitsluitend feiten uit het lesmateriaal en verzin geen extra stof.`,
          temperature: 0.3,
        },
      })
    );

    const contentMarkdown = (response.text ?? "").trim();
    if (!contentMarkdown) {
      throw new Error("Lege samenvatting ontvangen van AI.");
    }

    const { data: summary, error: sumErr } = await supabase
      .from("summaries")
      .insert({
        user_id: user.id,
        subject_id: resolvedSubjectId,
        material_id: resolvedMaterialId,
        title: sourceTitle,
        format,
        content_markdown: contentMarkdown,
      })
      .select("*, subject:subjects(*)")
      .single();

    if (sumErr || !summary) {
      throw new Error("Kon samenvatting niet opslaan.");
    }

    return NextResponse.json({ summary, flashcards: [] }, { status: 201 });
  } catch (err) {
    console.error("Summary generation failed:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Kon geen samenvatting genereren. Probeer opnieuw.",
      },
      { status: 500 }
    );
  }
}

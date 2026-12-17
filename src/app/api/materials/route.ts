import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { pasteMaterialSchema } from "@/lib/validations/ai";
import { validateAndExtractFile } from "@/lib/materials/extract";
import {
  generateWithFallback,
  getGeminiClient,
  getModelCandidates,
} from "@/lib/ai/gemini";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("materials")
    .select("*, subject:subjects(*)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: "Kon lesmateriaal niet ophalen." },
      { status: 500 }
    );
  }

  return NextResponse.json({ materials: data ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  }

  const contentType = request.headers.get("content-type") || "";

  // Case 1: JSON pasted text
  if (contentType.includes("application/json")) {
    const body = await request.json().catch(() => null);
    const parsed = pasteMaterialSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Ongeldige invoer." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("materials")
      .insert({
        user_id: user.id,
        subject_id: parsed.data.subject_id ?? null,
        title: parsed.data.title,
        source_type: "pasted",
        mime_type: "text/plain",
        file_size_bytes: Buffer.byteLength(parsed.data.text, "utf8"),
        extracted_text: parsed.data.text,
      })
      .select("*, subject:subjects(*)")
      .single();

    if (error) {
      return NextResponse.json(
        { error: "Kon lesmateriaal niet opslaan." },
        { status: 500 }
      );
    }

    return NextResponse.json({ material: data }, { status: 201 });
  }

  // Case 2: Multipart file upload (PDF, DOCX, TXT, Image max 20 MB)
  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json({ error: "Ongeldig formulier." }, { status: 400 });
    }

    const file = formData.get("file");
    const rawTitle = String(formData.get("title") ?? "").trim();
    const rawSubjectId = String(formData.get("subject_id") ?? "").trim();

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Geen geldig bestand geselecteerd." },
        { status: 400 }
      );
    }

    let validated;
    try {
      validated = await validateAndExtractFile(file);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Ongeldig bestand." },
        { status: 400 }
      );
    }

    const materialId = crypto.randomUUID();
    const safeFilename = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
    const storagePath = `${user.id}/${materialId}/${safeFilename}`;
    const bytes = await file.arrayBuffer();

    const { error: uploadError } = await supabase.storage
      .from("materials")
      .upload(storagePath, bytes, {
        contentType: validated.mimeType,
        upsert: false,
      });

    if (uploadError) {
      console.error("Storage upload error:", uploadError);
      return NextResponse.json(
        { error: "Kon bestand niet uploaden naar opslag." },
        { status: 500 }
      );
    }

    // If image or scanned PDF with very little extracted text, extract text via Gemini multimodal OCR
    let extractedText = validated.extractedText;
    if ((validated.isImage || (validated.sourceType === "pdf" && extractedText.length < 30)) && process.env.GEMINI_API_KEY) {
      try {
        const ai = getGeminiClient();
        const base64 = Buffer.from(bytes).toString("base64");
        const ocrResp = await generateWithFallback(
          getModelCandidates(),
          (model) =>
            ai.models.generateContent({
              model,
              contents: [
                {
                  inlineData: {
                    mimeType: validated.mimeType,
                    data: base64,
                  },
                },
                "Transcribeer en beschrijf alle lesstof, tekst, tabellen en wiskundige formules (in LaTeX) uit dit document nauwkeurig in het Nederlands. Voeg geen verzonnen informatie toe.",
              ],
            })
        );
        if (ocrResp.text) {
          extractedText = ocrResp.text.trim().slice(0, 200_000);
        }
      } catch (ocrErr) {
        console.warn("Multimodal OCR fallback skipped:", ocrErr);
      }
    }

    const title = (rawTitle || file.name.replace(/\.[^.]+$/, "")).slice(0, 160);

    const { data, error } = await supabase
      .from("materials")
      .insert({
        id: materialId,
        user_id: user.id,
        subject_id: rawSubjectId || null,
        title,
        source_type: validated.sourceType,
        storage_path: storagePath,
        mime_type: validated.mimeType,
        file_size_bytes: file.size,
        extracted_text: extractedText,
      })
      .select("*, subject:subjects(*)")
      .single();

    if (error) {
      await supabase.storage.from("materials").remove([storagePath]);
      return NextResponse.json(
        { error: "Kon lesmateriaal niet opslaan in database." },
        { status: 500 }
      );
    }

    return NextResponse.json({ material: data }, { status: 201 });
  }

  return NextResponse.json(
    { error: "Niet-ondersteund Content-Type." },
    { status: 415 }
  );
}

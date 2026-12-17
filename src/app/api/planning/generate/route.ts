import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import { planningGenerateSchema, planningProposalSchema } from "@/lib/validations/study";
import { checkAiRateLimit } from "@/lib/ai/rate-limit";
import {
  generateWithFallback,
  getGeminiClient,
  getPlanningModelCandidates,
} from "@/lib/ai/gemini";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const limit = await checkAiRateLimit(user.id, "/api/planning/generate", 10);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Te veel planningverzoeken. Probeer het straks opnieuw." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = planningGenerateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Ongeldige invoer." }, { status: 400 });
  }

  const [{ data: assignments }, { data: exams }, { data: subjects }, { data: existingBlocks }] = await Promise.all([
    supabase.from("assignments").select("id,title,deadline,estimated_minutes,subject_id,status").eq("user_id", user.id).neq("status", "done"),
    supabase.from("exams").select("id,title,exam_date,difficulty,subject_id").eq("user_id", user.id),
    supabase.from("subjects").select("id,name").eq("user_id", user.id),
    supabase.from("study_blocks").select("start_time,end_time").eq("user_id", user.id).neq("status", "missed"),
  ]);

  const horizonEnd = new Date();
  horizonEnd.setDate(horizonEnd.getDate() + parsed.data.horizon_days);
  const prompt = JSON.stringify({
    horizon_from: new Date().toISOString(),
    horizon_to: horizonEnd.toISOString(),
    available_hours_per_weekday: parsed.data.available_hours,
    subjects: subjects ?? [],
    assignments: assignments ?? [],
    exams: exams ?? [],
    existing_blocks: existingBlocks ?? [],
  });

  const ai = getGeminiClient();
  const response = await generateWithFallback(getPlanningModelCandidates(), (model) =>
    ai.models.generateContent({
      model,
      contents: `Maak een realistische Nederlandstalige studieplanning als JSON. Gebruik alleen supplied subjects, assignments en exams. Plan geen blok na een gekoppelde deadline/toetsdatum. Houd rekening met bestaande blokken en beschikbare uren. Voeg korte pauzes toe. Data:\n${prompt}`,
      config: {
        systemInstruction: "Je bent een studieplanner. Antwoord uitsluitend met geldig JSON-object {blocks:[...]}. Geen markdown.",
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            blocks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  start_time: { type: Type.STRING },
                  end_time: { type: Type.STRING },
                  subject_id: { type: Type.STRING, nullable: true },
                  assignment_id: { type: Type.STRING, nullable: true },
                  exam_id: { type: Type.STRING, nullable: true },
                  block_type: { type: Type.STRING, enum: ["study", "break"] },
                },
                required: ["title", "start_time", "end_time", "subject_id", "assignment_id", "exam_id", "block_type"],
              },
            },
          },
          required: ["blocks"],
        },
      },
    })
  );

  const proposal = planningProposalSchema.safeParse(JSON.parse(response.text || '{"blocks":[]}' ));
  if (!proposal.success) {
    return NextResponse.json({ error: "De AI gaf een ongeldig planningvoorstel." }, { status: 502 });
  }

  const assignmentIds = new Set((assignments ?? []).map((a) => a.id));
  const examIds = new Set((exams ?? []).map((e) => e.id));
  const subjectIds = new Set((subjects ?? []).map((s) => s.id));
  const deadlineByAssignment = new Map((assignments ?? []).map((a) => [a.id, new Date(a.deadline).getTime()]));
  const examDateById = new Map((exams ?? []).map((e) => [e.id, new Date(e.exam_date).getTime()]));
  const occupied = (existingBlocks ?? []).map((b) => [new Date(b.start_time).getTime(), new Date(b.end_time).getTime()]);
  const validated: typeof proposal.data.blocks = [];

  for (const block of proposal.data.blocks) {
    const start = new Date(block.start_time);
    const end = new Date(block.end_time);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) continue;
    if (start < new Date() || start > horizonEnd) continue;
    if (block.assignment_id && !assignmentIds.has(block.assignment_id)) continue;
    if (block.exam_id && !examIds.has(block.exam_id)) continue;
    if (block.subject_id && !subjectIds.has(block.subject_id)) continue;
    const deadline = block.assignment_id ? deadlineByAssignment.get(block.assignment_id) : undefined;
    const examDate = block.exam_id ? examDateById.get(block.exam_id) : undefined;
    if ((deadline && end.getTime() > deadline) || (examDate && end.getTime() > examDate)) continue;
    if (occupied.some(([a, b]) => start.getTime() < b && end.getTime() > a)) continue;
    validated.push(block);
    occupied.push([start.getTime(), end.getTime()]);
  }

  return NextResponse.json({ blocks: validated });
}

import { z } from "zod";

export const summaryGenerateSchema = z
  .object({
    material_id: z.string().uuid().optional(),
    pasted_text: z.string().trim().max(150_000).optional(),
    title: z.string().trim().min(1).max(160).optional(),
    subject_id: z.string().uuid().nullable().optional(),
    format: z.enum(["short", "detailed", "bullets", "flashcards"]),
    flashcard_count: z.coerce.number().int().min(4).max(25).default(10),
  })
  .refine((d) => Boolean(d.material_id || (d.pasted_text && d.pasted_text.length >= 20)), {
    message: "Selecteer een bestaand lesmateriaal of plak minimaal 20 tekens tekst.",
  });

export const summaryUpdateSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  content_markdown: z.string().max(150_000).optional(),
});

export const flashcardArraySchema = z.object({
  cards: z
    .array(
      z.object({
        question: z.string().trim().min(2).max(600),
        answer: z.string().trim().min(1).max(1500),
      })
    )
    .min(1)
    .max(30),
});

export const flashcardUpdateSchema = z.object({
  mastered: z.boolean().optional(),
  increment_review: z.boolean().optional(),
});

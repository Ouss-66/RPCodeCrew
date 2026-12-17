import { z } from "zod";

export const chatCreateSchema = z.object({
  title: z.string().trim().min(1).max(160).default("Nieuw gesprek"),
  subject_id: z.string().uuid().nullable().optional(),
  mode: z.enum(["normal", "simple", "example", "quiz"]).default("normal"),
  selected_material_ids: z.array(z.string().uuid()).max(10).default([]),
});

export const chatUpdateSchema = chatCreateSchema.partial();

export const chatSendSchema = z.object({
  chatId: z.string().uuid(),
  message: z
    .string()
    .trim()
    .min(1, "Typ eerst een vraag.")
    .max(4000, "Bericht is te lang (max 4000 tekens)."),
  mode: z.enum(["normal", "simple", "example", "quiz"]).optional(),
  selected_material_ids: z.array(z.string().uuid()).max(10).optional(),
});

export const pasteMaterialSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Titel is verplicht.")
    .max(160, "Titel mag maximaal 160 tekens zijn."),
  subject_id: z.string().uuid().nullable().optional(),
  text: z
    .string()
    .trim()
    .min(20, "Plak minimaal 20 tekens lesstof.")
    .max(150_000, "Tekst is te lang."),
});

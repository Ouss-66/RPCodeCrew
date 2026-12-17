import { z } from "zod";

export const subjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Vaknaam is verplicht.")
    .max(80, "Vaknaam mag maximaal 80 tekens zijn."),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Ongeldige hex-kleurcode.")
    .default("#4F46E5"),
});

export const assignmentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Titel is verplicht.")
    .max(160, "Titel mag maximaal 160 tekens zijn."),
  subject_id: z.string().uuid().nullable().optional(),
  description: z.string().max(4000, "Beschrijving is te lang.").default(""),
  deadline: z.string().datetime({ offset: true, message: "Ongeldige deadline." }),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  estimated_minutes: z.coerce
    .number()
    .int()
    .min(5, "Minimale duur is 5 minuten.")
    .max(1200, "Maximale duur is 1200 minuten (20 uur).")
    .default(60),
  status: z.enum(["todo", "in_progress", "done"]).default("todo"),
});

export const assignmentUpdateSchema = assignmentSchema.partial();

export const examSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Toetstitel is verplicht.")
    .max(160, "Titel mag maximaal 160 tekens zijn."),
  subject_id: z.string().uuid().nullable().optional(),
  exam_date: z
    .string()
    .datetime({ offset: true, message: "Ongeldige toetsdatum." }),
  difficulty: z.coerce.number().int().min(1).max(5).default(3),
  notes: z.string().max(2000).default(""),
});

export const examUpdateSchema = examSchema.partial();

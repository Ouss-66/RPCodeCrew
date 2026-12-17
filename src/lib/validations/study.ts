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

export const planningGenerateSchema = z.object({
  horizon_days: z.coerce.number().int().min(1).max(30).default(14),
  available_hours: z
    .array(z.coerce.number().min(0).max(24))
    .length(7)
    .default([2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2]),
});

export const planningProposalSchema = z.object({
  blocks: z.array(
    z.object({
      title: z.string().trim().min(1).max(160),
      start_time: z.string(),
      end_time: z.string(),
      subject_id: z.string().uuid().nullable(),
      assignment_id: z.string().uuid().nullable(),
      exam_id: z.string().uuid().nullable(),
      block_type: z.enum(["study", "break"]),
    })
  ),
});

export const studyBlockCreateSchema = z.object({
  title: z.string().trim().min(1).max(160),
  start_time: z.string().datetime({ offset: true }),
  end_time: z.string().datetime({ offset: true }),
  subject_id: z.string().uuid().nullable().optional(),
  assignment_id: z.string().uuid().nullable().optional(),
  exam_id: z.string().uuid().nullable().optional(),
  block_type: z.enum(["study", "break"]).default("study"),
  status: z.enum(["planned", "completed", "missed"]).default("planned"),
  ai_generated: z.boolean().default(false),
});

export const studyBlockUpdateSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  start_time: z.string().datetime({ offset: true }).optional(),
  end_time: z.string().datetime({ offset: true }).optional(),
  status: z.enum(["planned", "completed", "missed"]).optional(),
  subject_id: z.string().uuid().nullable().optional(),
  assignment_id: z.string().uuid().nullable().optional(),
  exam_id: z.string().uuid().nullable().optional(),
});

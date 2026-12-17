export type Locale = "nl" | "en";

export type Priority = "low" | "medium" | "high";
export type AssignmentStatus = "todo" | "in_progress" | "done";
export type StudyBlockType = "study" | "break";
export type StudyBlockStatus = "planned" | "completed" | "missed";
export type MaterialSourceType = "pdf" | "docx" | "txt" | "image" | "pasted";
export type SummaryFormat = "short" | "detailed" | "bullets" | "flashcards";
export type ChatMode = "normal" | "simple" | "example" | "quiz";

export interface Profile {
  id: string;
  full_name: string;
  school_level: string;
  is_minor: boolean;
  consent_accepted_at: string | null;
  preferred_locale: Locale;
  daily_study_hours: number;
  current_streak: number;
  longest_streak: number;
  last_study_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface Assignment {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  description: string;
  deadline: string;
  priority: Priority;
  estimated_minutes: number;
  status: AssignmentStatus;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  subject?: Subject | null;
}

export interface Exam {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  exam_date: string;
  difficulty: number;
  notes: string;
  created_at: string;
  updated_at: string;
  subject?: Subject | null;
}

export interface StudyBlock {
  id: string;
  user_id: string;
  subject_id: string | null;
  assignment_id: string | null;
  exam_id: string | null;
  title: string;
  start_time: string;
  end_time: string;
  block_type: StudyBlockType;
  status: StudyBlockStatus;
  ai_generated: boolean;
  created_at: string;
  updated_at: string;
  subject?: Subject | null;
}

export interface Material {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  source_type: MaterialSourceType;
  storage_path: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  extracted_text: string;
  created_at: string;
  subject?: Subject | null;
}

export interface Summary {
  id: string;
  user_id: string;
  subject_id: string | null;
  material_id: string | null;
  title: string;
  format: SummaryFormat;
  content_markdown: string;
  created_at: string;
  updated_at: string;
  subject?: Subject | null;
}

export interface Flashcard {
  id: string;
  user_id: string;
  summary_id: string;
  question: string;
  answer: string;
  mastered: boolean;
  review_count: number;
  created_at: string;
}

export interface Chat {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  mode: ChatMode;
  selected_material_ids: string[];
  created_at: string;
  updated_at: string;
  subject?: Subject | null;
}

export interface ChatMessage {
  id: string;
  user_id: string;
  chat_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

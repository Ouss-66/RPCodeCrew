-- Covering indexes for foreign keys (Supabase Performance Advisor)
create index if not exists idx_assignments_subject_id on public.assignments(subject_id);
create index if not exists idx_chats_subject_id on public.chats(subject_id);
create index if not exists idx_exams_subject_id on public.exams(subject_id);
create index if not exists idx_materials_subject_id on public.materials(subject_id);
create index if not exists idx_study_blocks_assignment_id on public.study_blocks(assignment_id);
create index if not exists idx_study_blocks_exam_id on public.study_blocks(exam_id);
create index if not exists idx_study_blocks_subject_id on public.study_blocks(subject_id);
create index if not exists idx_summaries_material_id on public.summaries(material_id);
create index if not exists idx_summaries_subject_id on public.summaries(subject_id);

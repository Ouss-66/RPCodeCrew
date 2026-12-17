"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckSquare,
  Clock,
  FileText,
  Flame,
  GraduationCap,
  Loader2,
  MessageSquareText,
  Plus,
  Trash2,
} from "lucide-react";
import type { Assignment, Exam, StudyBlock, Subject } from "@/types/database";
import { cn, formatDateNL, formatMinutes } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "sonner";

interface DashboardClientProps {
  greetingName: string;
  currentStreak: number;
  dailyStudyHours: number;
  initialAssignments: Assignment[];
  initialExams: Exam[];
  initialStudyBlocks: StudyBlock[];
  subjects: Subject[];
}

export function DashboardClient({
  greetingName,
  currentStreak,
  dailyStudyHours,
  initialAssignments,
  initialExams,
  initialStudyBlocks,
  subjects,
}: DashboardClientProps) {
  const [assignments, setAssignments] =
    React.useState<Assignment[]>(initialAssignments);
  const [exams, setExams] = React.useState<Exam[]>(initialExams);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  // Quick Exam Modal
  const [examModalOpen, setExamModalOpen] = React.useState(false);
  const [examTitle, setExamTitle] = React.useState("");
  const [examSubjectId, setExamSubjectId] = React.useState("");
  const [examDate, setExamDate] = React.useState(() => {
    const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
      d.getDate()
    )}T09:00`;
  });
  const [examDifficulty, setExamDifficulty] = React.useState("3");
  const [examNotes, setExamNotes] = React.useState("");
  const [savingExam, setSavingExam] = React.useState(false);

  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  const totalCount = assignments.length;
  const doneCount = assignments.filter((a) => a.status === "done").length;
  const openCount = totalCount - doneCount;
  const progressPct =
    totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const todaysAndOverdueTasks = React.useMemo(() => {
    return assignments
      .filter((a) => {
        if (a.status === "done") return false;
        return new Date(a.deadline).getTime() <= endOfToday.getTime();
      })
      .sort(
        (a, b) =>
          new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
      );
  }, [assignments, endOfToday]);

  const upcomingAssignments = React.useMemo(() => {
    return assignments
      .filter((a) => a.status !== "done")
      .sort(
        (a, b) =>
          new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
      )
      .slice(0, 5);
  }, [assignments]);

  async function toggleAssignment(item: Assignment) {
    const nextStatus = item.status === "done" ? "todo" : "done";
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/assignments/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Fout bij bijwerken");
      setAssignments((prev) =>
        prev.map((a) => (a.id === item.id ? data.assignment : a))
      );
      toast.success(
        nextStatus === "done"
          ? `"${item.title}" afgevinkt!`
          : `"${item.title}" heropend.`
      );
    } catch {
      toast.error("Kon opdracht niet bijwerken.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddExam(e: React.FormEvent) {
    e.preventDefault();
    if (!examTitle.trim() || !examDate) return;
    setSavingExam(true);
    try {
      const res = await fetch("/api/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: examTitle.trim(),
          subject_id: examSubjectId || null,
          exam_date: new Date(examDate).toISOString(),
          difficulty: Number(examDifficulty) || 3,
          notes: examNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Opslaan mislukt");
      setExams((prev) =>
        [...prev, data.exam].sort(
          (a, b) =>
            new Date(a.exam_date).getTime() - new Date(b.exam_date).getTime()
        )
      );
      setExamTitle("");
      setExamNotes("");
      setExamModalOpen(false);
      toast.success("Toets toegevoegd.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Kon toets niet opslaan.");
    } finally {
      setSavingExam(false);
    }
  }

  async function handleDeleteExam(exam: Exam) {
    setBusyId(exam.id);
    try {
      const res = await fetch(`/api/exams/${exam.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Verwijderen mislukt");
      setExams((prev) => prev.filter((x) => x.id !== exam.id));
      toast.success("Toets verwijderd.");
    } catch {
      toast.error("Kon toets niet verwijderen.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Welcome & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Hoi {greetingName}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Jouw studieoverzicht voor vandaag. Blijf gefocust en rustig werken.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/assignments">
            <Button size="sm">
              <Plus className="h-4 w-4" />
              Opdracht
            </Button>
          </Link>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setExamModalOpen(true)}
          >
            <GraduationCap className="h-4 w-4" />
            Toets toevoegen
          </Button>
          <Link href="/chat">
            <Button size="sm" variant="outline">
              <MessageSquareText className="h-4 w-4" />
              AI-hulp
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Openstaande opdrachten</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{openCount}</CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              href="/assignments"
              className="text-xs font-medium text-primary hover:underline"
            >
              Beheer opdrachten →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Komende toetsen</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {exams.length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              href="/planning"
              className="text-xs font-medium text-primary hover:underline"
            >
              Maak slimme planning →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Voortgang opdrachten</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {progressPct}%
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {doneCount} van {totalCount} afgerond
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Studiestreak</CardDescription>
            <CardTitle className="text-2xl tabular-nums flex items-center gap-2">
              <Flame className="h-5 w-5 text-amber-500" />
              {currentStreak} dagen
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Doel: {dailyStudyHours} uur per dag
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Taken van vandaag */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CheckSquare className="h-4 w-4 text-primary" />
                Taken van vandaag &amp; urgent
              </CardTitle>
              <CardDescription>
                Vink direct af zodra je klaar bent
              </CardDescription>
            </div>
            <Link
              href="/assignments"
              className="text-xs font-medium text-primary hover:underline"
            >
              Alles zien
            </Link>
          </CardHeader>
          <CardContent>
            {todaysAndOverdueTasks.length === 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Geen opdrachten met deadline vandaag.
                </p>
                {upcomingAssignments.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-border">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Eerstvolgende deadlines
                    </p>
                    {upcomingAssignments.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-lg border border-border p-2.5 text-sm"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => toggleAssignment(item)}
                            disabled={busyId === item.id}
                            aria-label={`Vink "${item.title}" af`}
                            className="flex h-4 w-4 shrink-0 items-center justify-center rounded border border-input hover:border-primary cursor-pointer"
                          >
                            {busyId === item.id && (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            )}
                          </button>
                          <span className="truncate font-medium">
                            {item.title}
                          </span>
                        </div>
                        <span className="text-xs text-muted-foreground shrink-0 ml-2">
                          {formatDateNL(item.deadline)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <ul className="space-y-2.5">
                {todaysAndOverdueTasks.map((item) => {
                  const late = new Date(item.deadline).getTime() < now.getTime();
                  return (
                    <li
                      key={item.id}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-lg border p-3 text-sm",
                        late
                          ? "border-red-300 bg-red-50/40 dark:border-red-900/60 dark:bg-red-950/20"
                          : "border-border"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleAssignment(item)}
                          disabled={busyId === item.id}
                          aria-label={`Vink "${item.title}" af`}
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-input bg-card hover:border-primary cursor-pointer"
                        >
                          {busyId === item.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            item.status === "done" && (
                              <Check className="h-3.5 w-3.5 text-primary" />
                            )
                          )}
                        </button>
                        <div className="min-w-0">
                          <p className="font-medium truncate">{item.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatMinutes(item.estimated_minutes)}
                            {item.subject ? ` • ${item.subject.name}` : ""}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {late && (
                          <Badge variant="destructive" className="gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            Te laat
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground">
                          {formatDateNL(item.deadline, true)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Komende toetsen */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-primary" />
                Komende toetsen
              </CardTitle>
              <CardDescription>
                Gebruikt door de Slimme Planner voor je studierooster
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setExamModalOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              Toets
            </Button>
          </CardHeader>
          <CardContent>
            {exams.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nog geen komende toetsen ingevoerd. Voeg een toets toe om alvast
                vooruit te plannen.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {exams.map((exam) => (
                  <li
                    key={exam.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 text-sm"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium truncate">
                          {exam.title}
                        </span>
                        {exam.subject && (
                          <Badge variant="outline" className="gap-1">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: exam.subject.color }}
                            />
                            {exam.subject.name}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatDateNL(exam.exam_date, true)} • Moeilijkheid:{" "}
                        {exam.difficulty}/5
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteExam(exam)}
                      disabled={busyId === exam.id}
                      aria-label={`Verwijder toets ${exam.title}`}
                      className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Studieblokken van vandaag & Snelle acties */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              Studieblokken vandaag
            </CardTitle>
          </CardHeader>
          <CardContent>
            {initialStudyBlocks.length === 0 ? (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  Je hebt voor vandaag nog geen studieblokken ingepland.
                </p>
                <Link href="/planning">
                  <Button variant="outline" size="sm">
                    <CalendarDays className="h-4 w-4" />
                    Open Slimme Planning
                  </Button>
                </Link>
              </div>
            ) : (
              <ul className="space-y-2">
                {initialStudyBlocks.map((block) => (
                  <li
                    key={block.id}
                    className="flex items-center justify-between rounded-lg border border-border p-3 text-sm"
                  >
                    <span className="font-medium">{block.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(block.start_time).toLocaleTimeString("nl-NL", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      –{" "}
                      {new Date(block.end_time).toLocaleTimeString("nl-NL", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Snelle acties</CardTitle>
            <CardDescription>Spring direct naar een studietool</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Link
              href="/chat"
              className="flex items-center gap-3 rounded-xl border border-border p-3.5 hover:bg-muted/60 transition-colors"
            >
              <MessageSquareText className="h-5 w-5 text-primary shrink-0" />
              <div>
                <p className="text-sm font-medium">Vraag aan AI-tutor</p>
                <p className="text-xs text-muted-foreground">
                  Uitleg of overhoring
                </p>
              </div>
            </Link>
            <Link
              href="/summaries"
              className="flex items-center gap-3 rounded-xl border border-border p-3.5 hover:bg-muted/60 transition-colors"
            >
              <FileText className="h-5 w-5 text-primary shrink-0" />
              <div>
                <p className="text-sm font-medium">Lesstof samenvatten</p>
                <p className="text-xs text-muted-foreground">
                  PDF, DOCX of flashcards
                </p>
              </div>
            </Link>
            <Link
              href="/planning"
              className="flex items-center gap-3 rounded-xl border border-border p-3.5 hover:bg-muted/60 transition-colors"
            >
              <CalendarDays className="h-5 w-5 text-primary shrink-0" />
              <div>
                <p className="text-sm font-medium">Slimme planning</p>
                <p className="text-xs text-muted-foreground">
                  Blokken met pauzes
                </p>
              </div>
            </Link>
            <Link
              href="/assignments"
              className="flex items-center gap-3 rounded-xl border border-border p-3.5 hover:bg-muted/60 transition-colors"
            >
              <CheckSquare className="h-5 w-5 text-primary shrink-0" />
              <div>
                <p className="text-sm font-medium">Alle opdrachten</p>
                <p className="text-xs text-muted-foreground">
                  Filteren &amp; afvinken
                </p>
              </div>
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Add Exam Modal */}
      <Dialog
        open={examModalOpen}
        onOpenChange={setExamModalOpen}
        title="Nieuwe toets toevoegen"
      >
        <form onSubmit={handleAddExam} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="examTitle">Titel *</Label>
            <Input
              id="examTitle"
              required
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              placeholder="Bijv. SE Wiskunde B: Differentiëren"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="examSubject">Vak</Label>
              <Select
                id="examSubject"
                value={examSubjectId}
                onChange={(e) => setExamSubjectId(e.target.value)}
              >
                <option value="">Geen vak gekozen</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="examDate">Datum &amp; tijd *</Label>
              <Input
                id="examDate"
                type="datetime-local"
                required
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="examDifficulty">Moeilijkheid (1 = makkelijk, 5 = pittig)</Label>
            <Select
              id="examDifficulty"
              value={examDifficulty}
              onChange={(e) => setExamDifficulty(e.target.value)}
            >
              <option value="1">1 - Makkelijk</option>
              <option value="2">2 - Redelijk</option>
              <option value="3">3 - Gemiddeld</option>
              <option value="4">4 - Lastig</option>
              <option value="5">5 - Zeer moeilijk</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="examNotes">Stof / Notities</Label>
            <Textarea
              id="examNotes"
              value={examNotes}
              onChange={(e) => setExamNotes(e.target.value)}
              placeholder="Bijv. Hoofdstuk 3 t/m 5 + samenvatting"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setExamModalOpen(false)}
            >
              Annuleren
            </Button>
            <Button type="submit" disabled={savingExam}>
              {savingExam && <Loader2 className="h-4 w-4 animate-spin" />}
              Toets opslaan
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

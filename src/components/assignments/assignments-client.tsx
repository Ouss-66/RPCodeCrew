"use client";

import * as React from "react";
import {
  AlertTriangle,
  BookMarked,
  Check,
  Clock,
  Edit3,
  Filter,
  Loader2,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import type {
  Assignment,
  AssignmentStatus,
  Priority,
  Subject,
} from "@/types/database";
import { cn, formatDateNL, formatMinutes } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { SubjectsManagerDialog } from "@/components/subjects/subjects-manager-dialog";
import { toast } from "sonner";

type StatusFilter = "all" | "open" | "overdue" | "done";
type SortOption =
  | "deadline_asc"
  | "deadline_desc"
  | "priority_desc"
  | "duration_desc"
  | "created_desc";

const PRIORITY_LABELS: Record<Priority, string> = {
  low: "Laag",
  medium: "Gemiddeld",
  high: "Hoog",
};

const PRIORITY_WEIGHT: Record<Priority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

function toLocalDatetimeInput(iso?: string): string {
  const d = iso ? new Date(iso) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function AssignmentsClient({
  initialAssignments,
  initialSubjects,
}: {
  initialAssignments: Assignment[];
  initialSubjects: Subject[];
}) {
  const [assignments, setAssignments] =
    React.useState<Assignment[]>(initialAssignments);
  const [subjects, setSubjects] = React.useState<Subject[]>(initialSubjects);

  // Filters & sorting
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all");
  const [subjectFilter, setSubjectFilter] = React.useState<string>("all");
  const [priorityFilter, setPriorityFilter] = React.useState<string>("all");
  const [sortBy, setSortBy] = React.useState<SortOption>("deadline_asc");

  // Modals
  const [subjectsModalOpen, setSubjectsModalOpen] = React.useState(false);
  const [formModalOpen, setFormModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Assignment | null>(null);
  const [deletingTarget, setDeletingTarget] = React.useState<Assignment | null>(
    null
  );

  // Form state
  const [title, setTitle] = React.useState("");
  const [subjectId, setSubjectId] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [deadlineLocal, setDeadlineLocal] = React.useState("");
  const [priority, setPriority] = React.useState<Priority>("medium");
  const [estimatedMinutes, setEstimatedMinutes] = React.useState("60");
  const [status, setStatus] = React.useState<AssignmentStatus>("todo");
  const [saving, setSaving] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const now = new Date();
  const isOverdue = (a: Assignment) =>
    a.status !== "done" && new Date(a.deadline).getTime() < now.getTime();

  const openCount = assignments.filter((a) => a.status !== "done").length;
  const overdueCount = assignments.filter((a) => isOverdue(a)).length;
  const doneCount = assignments.filter((a) => a.status === "done").length;

  function openCreateModal() {
    setEditing(null);
    setTitle("");
    setSubjectId("");
    setDescription("");
    setDeadlineLocal(toLocalDatetimeInput());
    setPriority("medium");
    setEstimatedMinutes("60");
    setStatus("todo");
    setFormModalOpen(true);
  }

  function openEditModal(item: Assignment) {
    setEditing(item);
    setTitle(item.title);
    setSubjectId(item.subject_id ?? "");
    setDescription(item.description ?? "");
    setDeadlineLocal(toLocalDatetimeInput(item.deadline));
    setPriority(item.priority);
    setEstimatedMinutes(String(item.estimated_minutes));
    setStatus(item.status);
    setFormModalOpen(true);
  }

  async function handleSaveForm(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !deadlineLocal) {
      toast.error("Vul minimaal een titel en deadline in.");
      return;
    }

    const isoDeadline = new Date(deadlineLocal).toISOString();
    const payload = {
      title: title.trim(),
      subject_id: subjectId || null,
      description: description.trim(),
      deadline: isoDeadline,
      priority,
      estimated_minutes: Number(estimatedMinutes) || 60,
      status,
    };

    setSaving(true);
    try {
      const url = editing
        ? `/api/assignments/${editing.id}`
        : "/api/assignments";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Opslaan mislukt");

      if (editing) {
        setAssignments((prev) =>
          prev.map((a) => (a.id === editing.id ? data.assignment : a))
        );
        toast.success("Opdracht bijgewerkt.");
      } else {
        setAssignments((prev) => [data.assignment, ...prev]);
        toast.success("Opdracht toegevoegd.");
      }
      setFormModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Kon niet opslaan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleDone(item: Assignment) {
    const nextStatus: AssignmentStatus =
      item.status === "done" ? "todo" : "done";
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/assignments/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Kon status niet wijzigen");
      setAssignments((prev) =>
        prev.map((a) => (a.id === item.id ? data.assignment : a))
      );
      toast.success(
        nextStatus === "done"
          ? `"${item.title}" afgevinkt!`
          : `"${item.title}" weer opengezet.`
      );
    } catch {
      toast.error("Kon status niet bijwerken.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingTarget) return;
    setBusyId(deletingTarget.id);
    try {
      const res = await fetch(`/api/assignments/${deletingTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Verwijderen mislukt");
      setAssignments((prev) => prev.filter((a) => a.id !== deletingTarget.id));
      toast.success("Opdracht verwijderd.");
      setDeletingTarget(null);
    } catch {
      toast.error("Kon opdracht niet verwijderen.");
    } finally {
      setBusyId(null);
    }
  }

  const filteredAndSorted = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = assignments.filter((a) => {
      if (q) {
        const matchTitle = a.title.toLowerCase().includes(q);
        const matchDesc = a.description.toLowerCase().includes(q);
        if (!matchTitle && !matchDesc) return false;
      }
      if (statusFilter === "open" && a.status === "done") return false;
      if (statusFilter === "done" && a.status !== "done") return false;
      if (statusFilter === "overdue" && !isOverdue(a)) return false;
      if (subjectFilter !== "all" && a.subject_id !== subjectFilter) {
        return false;
      }
      if (priorityFilter !== "all" && a.priority !== priorityFilter) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      switch (sortBy) {
        case "deadline_asc":
          return (
            new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
          );
        case "deadline_desc":
          return (
            new Date(b.deadline).getTime() - new Date(a.deadline).getTime()
          );
        case "priority_desc":
          return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
        case "duration_desc":
          return b.estimated_minutes - a.estimated_minutes;
        case "created_desc":
          return (
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          );
      }
    });

    return list;
  }, [assignments, search, statusFilter, subjectFilter, priorityFilter, sortBy]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Opdrachten
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Beheer je huiswerk, deadlines, prioriteiten en geschatte studietijd.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setSubjectsModalOpen(true)}
          >
            <BookMarked className="h-4 w-4" />
            Vakken beheren ({subjects.length})
          </Button>
          <Button type="button" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Nieuwe opdracht
          </Button>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid gap-3 grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Openstaand</p>
            <p className="text-2xl font-bold tabular-nums mt-0.5">{openCount}</p>
          </CardContent>
        </Card>
        <Card
          className={
            overdueCount > 0
              ? "border-red-300 bg-red-50/50 dark:border-red-900/60 dark:bg-red-950/20"
              : ""
          }
        >
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Te laat</p>
            <p
              className={cn(
                "text-2xl font-bold tabular-nums mt-0.5",
                overdueCount > 0 && "text-red-600 dark:text-red-400"
              )}
            >
              {overdueCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Afgerond</p>
            <p className="text-2xl font-bold tabular-nums mt-0.5 text-emerald-600 dark:text-emerald-400">
              {doneCount}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Overdue Warning Banner */}
      {overdueCount > 0 && statusFilter !== "done" && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <span>
              Je hebt <strong>{overdueCount}</strong>{" "}
              {overdueCount === 1 ? "opdracht" : "opdrachten"} waarvan de
              deadline is verstreken.
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setStatusFilter("overdue")}
            className="shrink-0"
          >
            Alleen te late tonen
          </Button>
        </div>
      )}

      {/* Search, Filter & Sort Controls */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Zoek op titel of beschrijving..."
                aria-label="Zoek opdrachten"
                className="pl-9"
              />
            </div>

            <div className="md:col-span-2">
              <Select
                aria-label="Filter op status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as StatusFilter)
                }
              >
                <option value="all">Alle statussen</option>
                <option value="open">Openstaand</option>
                <option value="overdue">Te laat</option>
                <option value="done">Afgerond</option>
              </Select>
            </div>

            <div className="md:col-span-2">
              <Select
                aria-label="Filter op vak"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
              >
                <option value="all">Alle vakken</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="md:col-span-2">
              <Select
                aria-label="Filter op prioriteit"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
              >
                <option value="all">Alle prioriteiten</option>
                <option value="high">Hoog</option>
                <option value="medium">Gemiddeld</option>
                <option value="low">Laag</option>
              </Select>
            </div>

            <div className="md:col-span-2">
              <Select
                aria-label="Sorteren"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
              >
                <option value="deadline_asc">Deadline (vroegst)</option>
                <option value="deadline_desc">Deadline (laatst)</option>
                <option value="priority_desc">Prioriteit (hoogst)</option>
                <option value="duration_desc">Duur (langst)</option>
                <option value="created_desc">Nieuwste eerst</option>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Assignment List */}
      {assignments.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-primary">
              <Filter className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-semibold">Nog geen opdrachten</h2>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Voeg je eerste huiswerkopdracht, verslag of project toe om deadlines
              bij te houden en slim in te plannen.
            </p>
            <Button type="button" onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Eerste opdracht toevoegen
            </Button>
          </CardContent>
        </Card>
      ) : filteredAndSorted.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center space-y-2">
            <p className="font-medium">Geen opdrachten gevonden</p>
            <p className="text-sm text-muted-foreground">
              Pas je zoekterm of filters aan om andere opdrachten te zien.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
                setSubjectFilter("all");
                setPriorityFilter("all");
              }}
            >
              Filters wissen
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filteredAndSorted.map((item) => {
            const late = isOverdue(item);
            const done = item.status === "done";
            const subj =
              item.subject ||
              subjects.find((s) => s.id === item.subject_id) ||
              null;

            return (
              <Card
                key={item.id}
                className={cn(
                  "transition-colors",
                  late &&
                    "border-red-300 bg-red-50/30 dark:border-red-900/60 dark:bg-red-950/15",
                  done && "opacity-75"
                )}
              >
                <CardContent className="p-4 flex items-start gap-3.5">
                  <button
                    type="button"
                    onClick={() => handleToggleDone(item)}
                    disabled={busyId === item.id}
                    aria-label={
                      done
                        ? `Markeer "${item.title}" als openstaand`
                        : `Vink "${item.title}" af`
                    }
                    className={cn(
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer",
                      done
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-card hover:border-primary"
                    )}
                  >
                    {busyId === item.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      done && <Check className="h-3.5 w-3.5" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={cn(
                          "font-semibold text-sm sm:text-base",
                          done && "line-through text-muted-foreground"
                        )}
                      >
                        {item.title}
                      </h3>

                      {late && (
                        <Badge variant="destructive" className="gap-1">
                          <AlertTriangle className="h-3 w-3" />
                          Te laat
                        </Badge>
                      )}

                      {subj && (
                        <Badge variant="outline" className="gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: subj.color }}
                          />
                          {subj.name}
                        </Badge>
                      )}

                      <Badge
                        variant={
                          item.priority === "high"
                            ? "destructive"
                            : item.priority === "medium"
                            ? "warning"
                            : "secondary"
                        }
                      >
                        {PRIORITY_LABELS[item.priority]}
                      </Badge>
                    </div>

                    {item.description && (
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {item.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                      <span
                        className={cn(
                          "font-medium",
                          late && "text-red-600 dark:text-red-400"
                        )}
                      >
                        Deadline: {formatDateNL(item.deadline, true)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {formatMinutes(item.estimated_minutes)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditModal(item)}
                      aria-label={`Bewerk ${item.title}`}
                    >
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => setDeletingTarget(item)}
                      aria-label={`Verwijder ${item.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Dialog
        open={formModalOpen}
        onOpenChange={setFormModalOpen}
        title={editing ? "Opdracht bewerken" : "Nieuwe opdracht"}
      >
        <form onSubmit={handleSaveForm} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="assignTitle">Titel *</Label>
            <Input
              id="assignTitle"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Bijv. Hoofdstuk 4 opgaven maken"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="assignSubject">Vak</Label>
              <Select
                id="assignSubject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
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
              <Label htmlFor="assignDeadline">Deadline *</Label>
              <Input
                id="assignDeadline"
                type="datetime-local"
                required
                value={deadlineLocal}
                onChange={(e) => setDeadlineLocal(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="assignPriority">Prioriteit</Label>
              <Select
                id="assignPriority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
              >
                <option value="low">Laag</option>
                <option value="medium">Gemiddeld</option>
                <option value="high">Hoog</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="assignMinutes">Duur (minuten)</Label>
              <Input
                id="assignMinutes"
                type="number"
                min="5"
                max="1200"
                step="5"
                required
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="assignStatus">Status</Label>
              <Select
                id="assignStatus"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as AssignmentStatus)
                }
              >
                <option value="todo">Te doen</option>
                <option value="in_progress">Bezig</option>
                <option value="done">Afgerond</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="assignDesc">Beschrijving</Label>
            <Textarea
              id="assignDesc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notities, paginanummers of eisen..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormModalOpen(false)}
            >
              Annuleren
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? "Wijzigingen opslaan" : "Opdracht toevoegen"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog
        open={Boolean(deletingTarget)}
        onOpenChange={(open) => !open && setDeletingTarget(null)}
        title="Opdracht verwijderen"
        description={`Weet je zeker dat je "${deletingTarget?.title ?? ""}" wilt verwijderen?`}
      >
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setDeletingTarget(null)}
          >
            Annuleren
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirmDelete}
            disabled={busyId === deletingTarget?.id}
          >
            {busyId === deletingTarget?.id && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            Verwijderen
          </Button>
        </div>
      </Dialog>

      <SubjectsManagerDialog
        open={subjectsModalOpen}
        onOpenChange={setSubjectsModalOpen}
        subjects={subjects}
        onSubjectsChange={setSubjects}
      />
    </div>
  );
}

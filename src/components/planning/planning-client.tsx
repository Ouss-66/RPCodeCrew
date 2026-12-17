"use client";

import * as React from "react";
import { DndContext, DragEndEvent, useDraggable, useDroppable } from "@dnd-kit/core";
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Loader2, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Assignment, Exam, StudyBlock, Subject } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Proposal = {
  title: string;
  start_time: string;
  end_time: string;
  subject_id: string | null;
  assignment_id: string | null;
  exam_id: string | null;
  block_type: "study" | "break";
};

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function DraggableBlock({ block, onStatus, onDelete }: { block: StudyBlock; onStatus: (id: string, status: StudyBlock["status"]) => void; onDelete: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id: block.id });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className="rounded-lg border bg-card p-2 text-xs shadow-sm cursor-grab active:cursor-grabbing" style={{ transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined }}>
      <div className="font-medium leading-tight">{block.title}</div>
      <div className="mt-1 text-[11px] text-muted-foreground">
        {new Date(block.start_time).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}–
        {new Date(block.end_time).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}
      </div>
      <div className="mt-2 flex gap-1" onPointerDown={(e) => e.stopPropagation()}>
        {block.status !== "completed" && <button type="button" title="Afronden" onClick={() => onStatus(block.id, "completed")}><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /></button>}
        {block.status !== "missed" && <button type="button" title="Gemist" onClick={() => onStatus(block.id, "missed")}><CalendarDays className="h-3.5 w-3.5 text-amber-600" /></button>}
        <button type="button" title="Verwijderen" onClick={() => onDelete(block.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></button>
      </div>
    </div>
  );
}

function DroppableDay({ date, blocks, children }: { date: Date; blocks: StudyBlock[]; children: React.ReactNode }) {
  const id = `day-${localDateKey(date)}`;
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={cn("min-h-28 rounded-xl border p-2", isOver && "border-primary bg-primary/5")}>
      <div className="mb-2 flex items-center justify-between text-xs">
        <strong>{date.toLocaleDateString("nl-NL", { weekday: "short", day: "numeric" })}</strong>
        {blocks.length > 0 && <span className="text-muted-foreground">{blocks.length}</span>}
      </div>
      {children}
    </div>
  );
}

export function PlanningClient({ subjects, assignments, exams, initialBlocks, dailyStudyHours }: { subjects: Subject[]; assignments: Assignment[]; exams: Exam[]; initialBlocks: StudyBlock[]; dailyStudyHours: number }) {
  const [blocks, setBlocks] = React.useState(initialBlocks);
  const [view, setView] = React.useState<"week" | "month">("week");
  const [anchor, setAnchor] = React.useState(startOfDay(new Date()));
  const [horizon, setHorizon] = React.useState("14");
  const [hours, setHours] = React.useState(() => Array.from({ length: 7 }, (_, i) => i === 6 ? Math.min(dailyStudyHours, 2) : dailyStudyHours));
  const [generating, setGenerating] = React.useState(false);
  const [approving, setApproving] = React.useState(false);
  const [proposal, setProposal] = React.useState<Proposal[]>([]);

  const days = React.useMemo(() => {
    if (view === "week") {
      const mondayOffset = (anchor.getDay() + 6) % 7;
      const monday = new Date(anchor); monday.setDate(anchor.getDate() - mondayOffset);
      return Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); return d; });
    }
    const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const mondayOffset = (first.getDay() + 6) % 7;
    const gridStart = new Date(first); gridStart.setDate(first.getDate() - mondayOffset);
    return Array.from({ length: 35 }, (_, i) => { const d = new Date(gridStart); d.setDate(gridStart.getDate() + i); return d; });
  }, [anchor, view]);

  async function generate() {
    setGenerating(true);
    try {
      const res = await fetch("/api/planning/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ horizon_days: Number(horizon), available_hours: hours }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Planning genereren mislukt");
      setProposal(data.blocks ?? []);
      toast.success(`${data.blocks?.length ?? 0} studieblokken voorgesteld.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Planning genereren mislukt.");
    } finally {
      setGenerating(false);
    }
  }

  async function approve() {
    if (!proposal.length) return;
    setApproving(true);
    try {
      const res = await fetch("/api/study-blocks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ blocks: proposal.map((b) => ({ ...b, ai_generated: true })) }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Opslaan mislukt");
      setBlocks((prev) => [...prev, ...(data.blocks ?? [])]);
      setProposal([]);
      toast.success("Planning goedgekeurd en opgeslagen.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Opslaan mislukt.");
    } finally {
      setApproving(false);
    }
  }

  async function updateStatus(id: string, status: StudyBlock["status"]) {
    const res = await fetch(`/api/study-blocks/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    const data = await res.json();
    if (!res.ok) return toast.error(data.error || "Status bijwerken mislukt");
    setBlocks((prev) => prev.map((b) => b.id === id ? data.block : b));
  }

  async function deleteBlock(id: string) {
    const res = await fetch(`/api/study-blocks/${id}`, { method: "DELETE" });
    if (!res.ok) return toast.error("Blok verwijderen mislukt");
    setBlocks((prev) => prev.filter((b) => b.id !== id));
  }

  async function dragEnd(event: DragEndEvent) {
    const block = blocks.find((b) => b.id === String(event.active.id));
    if (!block || !event.over) return;
    const key = String(event.over.id).replace(/^day-/, "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
    const [year, month, day] = key.split("-").map(Number);
    const oldStart = new Date(block.start_time);
    const duration = new Date(block.end_time).getTime() - oldStart.getTime();
    const nextStart = new Date(year, month - 1, day, oldStart.getHours(), oldStart.getMinutes());
    const nextEnd = new Date(nextStart.getTime() + duration);
    const res = await fetch(`/api/study-blocks/${block.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ start_time: nextStart.toISOString(), end_time: nextEnd.toISOString() }) });
    const data = await res.json();
    if (!res.ok) return toast.error(data.error || "Blok verplaatsen mislukt");
    setBlocks((prev) => prev.map((b) => b.id === block.id ? data.block : b));
  }

  async function rescheduleMissed() {
    const missed = blocks.filter((b) => b.status === "missed");
    for (const block of missed) {
      const duration = new Date(block.end_time).getTime() - new Date(block.start_time).getTime();
      const next = new Date(); next.setDate(next.getDate() + 1); next.setHours(18, 0, 0, 0);
      await fetch(`/api/study-blocks/${block.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ start_time: next.toISOString(), end_time: new Date(next.getTime() + duration).toISOString(), status: "planned" }) });
    }
    if (missed.length) {
      const res = await fetch("/api/study-blocks");
      const data = await res.json();
      if (res.ok) setBlocks(data.blocks ?? []);
      toast.success(`${missed.length} gemiste blok(ken) opnieuw ingepland.`);
    }
  }

  function moveAnchor(direction: number) {
    setAnchor((current) => {
      const next = new Date(current);
      if (view === "week") next.setDate(next.getDate() + direction * 7);
      else next.setMonth(next.getMonth() + direction);
      return next;
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Slimme planning</h1>
        <p className="text-sm text-muted-foreground">Genereer, keur goed en beheer je studieblokken.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <Card>
          <CardHeader><CardTitle className="text-base">Planning maken</CardTitle><CardDescription>{assignments.length} opdrachten, {exams.length} toetsen</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div><label className="text-xs font-medium">Horizon (dagen)</label><Input type="number" min="1" max="30" value={horizon} onChange={(e) => setHorizon(e.target.value)} /></div>
            <div className="space-y-2">
              {["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"].map((day, i) => (
                <div key={day} className="flex items-center justify-between gap-2 text-xs"><span>{day}</span><Input type="number" min="0" max="24" step="0.5" className="h-8 w-20" value={hours[i]} onChange={(e) => setHours((prev) => prev.map((v, idx) => idx === i ? Number(e.target.value) : v))} /></div>
              ))}
            </div>
            <Button className="w-full" onClick={generate} disabled={generating}>{generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Voorstel maken</Button>
            {blocks.some((b) => b.status === "missed") && <Button variant="outline" className="w-full" onClick={rescheduleMissed}><RefreshCw className="h-4 w-4" />Gemiste blokken herplannen</Button>}
          </CardContent>
        </Card>

        {proposal.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="text-base">Voorstel controleren</CardTitle><CardDescription>Verwijder ongewenste blokken en keur daarna goed.</CardDescription></CardHeader>
            <CardContent className="space-y-2">
              <div className="max-h-52 space-y-2 overflow-y-auto">
                {proposal.map((b, i) => (
                  <div key={`${b.start_time}-${i}`} className="flex items-center justify-between rounded-lg border p-2 text-xs">
                    <div><strong>{b.title}</strong><div className="text-muted-foreground">{new Date(b.start_time).toLocaleString("nl-NL")} – {new Date(b.end_time).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}</div></div>
                    <button onClick={() => setProposal((prev) => prev.filter((_, idx) => idx !== i))}><Trash2 className="h-4 w-4 text-destructive" /></button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2"><Button onClick={approve} disabled={approving}>{approving && <Loader2 className="h-4 w-4 animate-spin" />}Goedkeuren</Button><Button variant="outline" onClick={() => setProposal([])}>Afwijzen</Button></div>
            </CardContent>
          </Card>
        )}
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div><CardTitle className="text-base">Kalender</CardTitle><CardDescription>Sleep blokken naar een andere dag.</CardDescription></div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setView(view === "week" ? "month" : "week")}>{view === "week" ? "Maand" : "Week"}</Button>
            <Button variant="outline" size="icon" onClick={() => moveAnchor(-1)}><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" onClick={() => moveAnchor(1)}><ChevronRight className="h-4 w-4" /></Button>
          </div>
        </CardHeader>
        <CardContent>
          <DndContext onDragEnd={dragEnd}>
            <div className={cn("grid gap-2", view === "week" ? "md:grid-cols-7" : "grid-cols-2 md:grid-cols-5 lg:grid-cols-7")}>
              {days.map((day) => {
                const key = localDateKey(day);
                const dayBlocks = blocks.filter((b) => localDateKey(new Date(b.start_time)) === key);
                return (
                  <DroppableDay key={key} date={day} blocks={dayBlocks}>
                    <div className="space-y-2">
                      {dayBlocks.map((block) => <DraggableBlock key={block.id} block={block} onStatus={updateStatus} onDelete={deleteBlock} />)}
                    </div>
                  </DroppableDay>
                );
              })}
            </div>
          </DndContext>
        </CardContent>
      </Card>
    </div>
  );
}

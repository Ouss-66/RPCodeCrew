"use client";

import * as React from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import type { Subject } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "sonner";

const COLOR_PRESETS = [
  "#4F46E5", // Indigo
  "#0EA5E9", // Sky
  "#10B981", // Emerald
  "#F59E0B", // Amber
  "#EF4444", // Red
  "#8B5CF6", // Violet
  "#EC4899", // Pink
  "#14B8A6", // Teal
];

interface SubjectsManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subjects: Subject[];
  onSubjectsChange: (subjects: Subject[]) => void;
}

export function SubjectsManagerDialog({
  open,
  onOpenChange,
  subjects,
  onSubjectsChange,
}: SubjectsManagerDialogProps) {
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState(COLOR_PRESETS[0]);
  const [saving, setSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), color }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Kon vak niet toevoegen");
      onSubjectsChange(
        [...subjects, data.subject].sort((a, b) => a.name.localeCompare(b.name))
      );
      setName("");
      toast.success(`Vak "${data.subject.name}" toegevoegd.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Fout bij opslaan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(subject: Subject) {
    setDeletingId(subject.id);
    try {
      const res = await fetch(`/api/subjects/${subject.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Kon vak niet verwijderen");
      onSubjectsChange(subjects.filter((s) => s.id !== subject.id));
      toast.success(`Vak "${subject.name}" verwijderd.`);
    } catch {
      toast.error("Verwijderen mislukt.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Vakken beheren"
      description="Voeg je schoolvakken toe om opdrachten, toetsen en chats overzichtelijk te ordenen."
    >
      <div className="space-y-5">
        <form onSubmit={handleAdd} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="subjectName">Nieuw vak</Label>
            <div className="flex gap-2">
              <Input
                id="subjectName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Bijv. Wiskunde B, Nederlands, Biologie"
                required
              />
              <Button type="submit" disabled={saving || !name.trim()}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Toevoegen
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Kleur:</span>
            <div className="flex flex-wrap gap-1.5">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setColor(preset)}
                  aria-label={`Kies kleur ${preset}`}
                  className={`h-6 w-6 rounded-full transition-transform cursor-pointer ${
                    color === preset
                      ? "ring-2 ring-ring ring-offset-2 ring-offset-card scale-110"
                      : "opacity-80 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: preset }}
                />
              ))}
            </div>
          </div>
        </form>

        <div className="border-t border-border pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2.5">
            Jouw vakken ({subjects.length})
          </h3>
          {subjects.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nog geen vakken toegevoegd.
            </p>
          ) : (
            <ul className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {subjects.map((subj) => (
                <li
                  key={subj.id}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: subj.color }}
                    />
                    <span className="font-medium truncate">{subj.name}</span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => handleDelete(subj)}
                    disabled={deletingId === subj.id}
                    aria-label={`Verwijder ${subj.name}`}
                  >
                    {deletingId === subj.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Dialog>
  );
}

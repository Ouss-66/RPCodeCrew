"use client";

import * as React from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FileText,
  FileUp,
  Layers,
  Loader2,
  Plus,
  RotateCw,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  Flashcard,
  Material,
  Subject,
  Summary,
  SummaryFormat,
} from "@/types/database";
import { cn, formatDateNL } from "@/lib/utils";
import { exportSummaryToPdf } from "@/lib/pdf/export-summary";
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
import { MarkdownRenderer } from "@/components/chat/markdown-renderer";
import { toast } from "sonner";

const FORMAT_LABELS: Record<SummaryFormat, string> = {
  short: "Kort",
  detailed: "Uitgebreid",
  bullets: "Bulletpoints",
  flashcards: "Flashcards",
};

export function SummariesClient({
  initialSummaries,
  initialFlashcards,
  initialMaterials,
  subjects,
}: {
  initialSummaries: Summary[];
  initialFlashcards: Flashcard[];
  initialMaterials: Material[];
  subjects: Subject[];
}) {
  const [summaries, setSummaries] = React.useState<Summary[]>(initialSummaries);
  const [flashcards, setFlashcards] =
    React.useState<Flashcard[]>(initialFlashcards);
  const [materials, setMaterials] = React.useState<Material[]>(initialMaterials);
  const [subjectOptions, setSubjectOptions] = React.useState<Subject[]>(subjects);
  const [showNewSubject, setShowNewSubject] = React.useState(false);
  const [newSubjectName, setNewSubjectName] = React.useState("");
  const [addingSubject, setAddingSubject] = React.useState(false);

  // Generator form state
  const [inputMode, setInputMode] = React.useState<"upload" | "paste" | "existing">(
    "paste"
  );
  const [title, setTitle] = React.useState("");
  const [subjectId, setSubjectId] = React.useState("");
  const [format, setFormat] = React.useState<SummaryFormat>("short");
  const [flashcardCount, setFlashcardCount] = React.useState("10");
  const [pastedText, setPastedText] = React.useState("");
  const [selectedMaterialId, setSelectedMaterialId] = React.useState(
    initialMaterials[0]?.id ?? ""
  );
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [generating, setGenerating] = React.useState(false);

  // Active summary viewer / editor
  const [activeId, setActiveId] = React.useState<string | null>(
    initialSummaries[0]?.id ?? null
  );
  const [isEditing, setIsEditing] = React.useState(false);
  const [editTitle, setEditTitle] = React.useState("");
  const [editContent, setEditContent] = React.useState("");
  const [savingEdit, setSavingEdit] = React.useState(false);

  // Flashcard study deck state
  const [cardIndex, setCardIndex] = React.useState(0);
  const [flipped, setFlipped] = React.useState(false);

  const activeSummary = summaries.find((s) => s.id === activeId) ?? null;
  const activeCards = React.useMemo(
    () => flashcards.filter((f) => f.summary_id === activeId),
    [flashcards, activeId]
  );

  async function handleCreateSubject() {
    const name = newSubjectName.trim();
    if (!name) return;
    setAddingSubject(true);
    try {
      const res = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, color: "#4F46E5" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Vak kon niet worden aangemaakt");

      setSubjectOptions((current) =>
        [...current, data.subject].sort((a, b) => a.name.localeCompare(b.name))
      );
      setSubjectId(data.subject.id);
      setNewSubjectName("");
      setShowNewSubject(false);
      toast.success(`Vak "${data.subject.name}" aangemaakt.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Vak aanmaken mislukt.");
    } finally {
      setAddingSubject(false);
    }
  }

  React.useEffect(() => {
    setIsEditing(false);
    setCardIndex(0);
    setFlipped(false);
    if (activeSummary) {
      setEditTitle(activeSummary.title);
      setEditContent(activeSummary.content_markdown);
    }
  }, [activeId, activeSummary?.id]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);

    try {
      let materialIdToUse =
        inputMode === "existing" ? selectedMaterialId : undefined;

      if (inputMode === "upload") {
        if (!selectedFile) {
          toast.error("Kies eerst een PDF, DOCX, TXT of afbeelding (max 20 MB).");
          setGenerating(false);
          return;
        }
        if (selectedFile.size > 20 * 1024 * 1024) {
          toast.error("Bestand is groter dan 20 MB.");
          setGenerating(false);
          return;
        }

        const fd = new FormData();
        fd.append("file", selectedFile);
        if (title.trim()) fd.append("title", title.trim());
        if (subjectId) fd.append("subject_id", subjectId);

        const uploadRes = await fetch("/api/materials", {
          method: "POST",
          body: fd,
        });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) {
          throw new Error(uploadData.error || "Uploaden mislukt");
        }
        setMaterials((prev) => [uploadData.material, ...prev]);
        materialIdToUse = uploadData.material.id;
      }

      const payload: Record<string, unknown> = {
        format,
        subject_id: subjectId || null,
        title: title.trim() || undefined,
        flashcard_count: Number(flashcardCount) || 10,
      };

      if (materialIdToUse) {
        payload.material_id = materialIdToUse;
      } else {
        payload.pasted_text = pastedText.trim();
      }

      const res = await fetch("/api/summaries/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Samenvatten mislukt");
      }

      setSummaries((prev) => [data.summary, ...prev]);
      if (Array.isArray(data.flashcards) && data.flashcards.length > 0) {
        setFlashcards((prev) => [...prev, ...data.flashcards]);
      }
      setActiveId(data.summary.id);
      setTitle("");
      setPastedText("");
      setSelectedFile(null);
      toast.success("Samenvatting gegenereerd en opgeslagen!");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Kon geen samenvatting maken."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveEdit() {
    if (!activeSummary) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/summaries/${activeSummary.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim() || activeSummary.title,
          content_markdown: editContent,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Opslaan mislukt");
      setSummaries((prev) =>
        prev.map((s) => (s.id === activeSummary.id ? data.summary : s))
      );
      setIsEditing(false);
      toast.success("Samenvatting bijgewerkt.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Opslaan mislukt.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteSummary(id: string) {
    try {
      const res = await fetch(`/api/summaries/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Verwijderen mislukt");
      const remaining = summaries.filter((s) => s.id !== id);
      setSummaries(remaining);
      setFlashcards((prev) => prev.filter((f) => f.summary_id !== id));
      if (activeId === id) {
        setActiveId(remaining[0]?.id ?? null);
      }
      toast.success("Samenvatting verwijderd.");
    } catch {
      toast.error("Kon samenvatting niet verwijderen.");
    }
  }

  async function handleToggleMastered(card: Flashcard) {
    try {
      const res = await fetch(`/api/flashcards/${card.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mastered: !card.mastered,
          increment_review: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error("Fout");
      setFlashcards((prev) =>
        prev.map((c) => (c.id === card.id ? data.flashcard : c))
      );
    } catch {
      toast.error("Kon flashcard-status niet bijwerken.");
    }
  }

  const currentCard = activeCards[cardIndex] ?? null;
  const masteredCount = activeCards.filter((c) => c.mastered).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          AI-Samenvatter
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Upload een PDF, DOCX, TXT of afbeelding (max 20 MB), of plak tekst om
          direct een samenvatting of flashcards te maken.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Generator & Saved List */}
        <div className="lg:col-span-5 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                Nieuwe samenvatting maken
              </CardTitle>
            </CardHeader>
            <form onSubmit={handleGenerate}>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-muted p-1">
                  {(
                    [
                      { id: "paste", label: "Tekst plakken" },
                      { id: "upload", label: "Bestand" },
                      { id: "existing", label: "Opgeslagen" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setInputMode(tab.id)}
                      className={cn(
                        "rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer",
                        inputMode === tab.id
                          ? "bg-card text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="sumTitle">Titel (optioneel)</Label>
                    <Input
                      id="sumTitle"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Bijv. H4 Staatsinrichting"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sumSubject">Vak</Label>
                    <Select
                      id="sumSubject"
                      value={subjectId}
                      onChange={(e) => setSubjectId(e.target.value)}
                    >
                      <option value="">Geen vak</option>
                      {subjectOptions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </Select>
                    <button
                      type="button"
                      onClick={() => setShowNewSubject((visible) => !visible)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <Plus className="h-3 w-3" />
                      Eigen vak aanmaken
                    </button>
                    {showNewSubject && (
                      <div className="flex gap-2">
                        <Input
                          value={newSubjectName}
                          onChange={(e) => setNewSubjectName(e.target.value)}
                          placeholder="Bijv. Filosofie"
                          aria-label="Naam nieuw vak"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleCreateSubject();
                            }
                          }}
                        />
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleCreateSubject}
                          disabled={addingSubject || !newSubjectName.trim()}
                        >
                          {addingSubject ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            "Toevoegen"
                          )}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                {inputMode === "paste" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="sumText">Plak lesstof</Label>
                    <Textarea
                      id="sumText"
                      rows={5}
                      value={pastedText}
                      onChange={(e) => setPastedText(e.target.value)}
                      placeholder="Plak hier aantekeningen, tekst uit je boek of een artikel (min. 20 tekens)..."
                    />
                  </div>
                )}

                {inputMode === "upload" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="sumFile">
                      Bestand kiezen (PDF, DOCX, TXT, PNG, JPG, WEBP — max 20 MB)
                    </Label>
                    <label
                      htmlFor="sumFile"
                      className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border p-5 text-center cursor-pointer hover:bg-muted/40 transition-colors"
                    >
                      <FileUp className="h-6 w-6 text-primary mb-1.5" />
                      <span className="text-xs font-medium">
                        {selectedFile
                          ? `${selectedFile.name} (${(
                              selectedFile.size /
                              (1024 * 1024)
                            ).toFixed(2)} MB)`
                          : "Klik om een bestand te kiezen"}
                      </span>
                      <input
                        id="sumFile"
                        type="file"
                        accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
                        className="sr-only"
                        onChange={(e) =>
                          setSelectedFile(e.target.files?.[0] ?? null)
                        }
                      />
                    </label>
                  </div>
                )}

                {inputMode === "existing" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="sumExisting">Kies geüpload materiaal</Label>
                    <Select
                      id="sumExisting"
                      value={selectedMaterialId}
                      onChange={(e) => setSelectedMaterialId(e.target.value)}
                    >
                      {materials.length === 0 ? (
                        <option value="">Nog geen opgeslagen materiaal</option>
                      ) : (
                        materials.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.title} ({m.source_type.toUpperCase()})
                          </option>
                        ))
                      )}
                    </Select>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="sumFormat">Formaat</Label>
                    <Select
                      id="sumFormat"
                      value={format}
                      onChange={(e) =>
                        setFormat(e.target.value as SummaryFormat)
                      }
                    >
                      <option value="short">Kort</option>
                      <option value="detailed">Uitgebreid</option>
                      <option value="bullets">Bulletpoints</option>
                      <option value="flashcards">Flashcards</option>
                    </Select>
                  </div>
                  {format === "flashcards" && (
                    <div className="space-y-1.5">
                      <Label htmlFor="cardCount">Aantal kaarten</Label>
                      <Input
                        id="cardCount"
                        type="number"
                        min="4"
                        max="25"
                        value={flashcardCount}
                        onChange={(e) => setFlashcardCount(e.target.value)}
                      />
                    </div>
                  )}
                </div>

                <Button type="submit" className="w-full" disabled={generating}>
                  {generating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  {generating
                    ? "Bezig met verwerken..."
                    : "Genereer met AI"}
                </Button>
              </CardContent>
            </form>
          </Card>

          {/* Saved Summaries List */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Opgeslagen samenvattingen ({summaries.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {summaries.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Je hebt nog geen samenvattingen opgeslagen.
                </p>
              ) : (
                <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
                  {[
                    ...subjectOptions.map((subject) => ({
                      id: subject.id,
                      name: subject.name,
                      items: summaries.filter(
                        (summary) =>
                          summary.subject_id === subject.id ||
                          summary.subject?.id === subject.id
                      ),
                    })),
                    {
                      id: "none",
                      name: "Zonder vak",
                      items: summaries.filter((summary) => !summary.subject_id),
                    },
                  ]
                    .filter((group) => group.items.length > 0)
                    .map((group) => (
                      <section key={group.id} className="space-y-2">
                        <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          <span
                            className="h-2.5 w-2.5 rounded-full bg-primary"
                            style={
                              group.id === "none"
                                ? { backgroundColor: "#94a3b8" }
                                : {
                                    backgroundColor:
                                      subjectOptions.find(
                                        (subject) => subject.id === group.id
                                      )?.color ?? "#4F46E5",
                                  }
                            }
                          />
                          {group.name} ({group.items.length})
                        </h3>
                        <ul className="space-y-2">
                          {group.items.map((sum) => (
                            <li
                              key={sum.id}
                              onClick={() => setActiveId(sum.id)}
                              className={cn(
                                "flex items-center justify-between gap-2 rounded-xl border p-3 text-sm cursor-pointer transition-colors",
                                activeId === sum.id
                                  ? "border-primary bg-secondary/60"
                                  : "border-border hover:bg-muted/50"
                              )}
                            >
                              <div className="min-w-0 flex-1">
                                <p className="font-medium truncate">{sum.title}</p>
                                <div className="mt-1 flex items-center gap-2">
                                  <Badge variant="outline">
                                    {FORMAT_LABELS[sum.format]}
                                  </Badge>
                                </div>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteSummary(sum.id);
                                }}
                                aria-label={`Verwijder ${sum.title}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Active Summary / Flashcard Deck */}
        <div className="lg:col-span-7">
          {!activeSummary ? (
            <Card className="h-full min-h-[420px] flex items-center justify-center">
              <CardContent className="text-center space-y-2 p-8 max-w-sm">
                <FileText className="h-10 w-10 text-muted-foreground mx-auto" />
                <h2 className="text-base font-semibold">
                  Geen samenvatting geselecteerd
                </h2>
                <p className="text-sm text-muted-foreground">
                  Maak links een nieuwe samenvatting of kies er een uit je lijst
                  om te lezen, bewerken of als PDF te exporteren.
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="secondary">
                      {FORMAT_LABELS[activeSummary.format]}
                    </Badge>
                    {activeSummary.subject && (
                      <Badge variant="outline">
                        {activeSummary.subject.name}
                      </Badge>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {formatDateNL(activeSummary.updated_at)}
                    </span>
                  </div>
                  <CardTitle className="mt-1.5 text-xl truncate">
                    {activeSummary.title}
                  </CardTitle>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditing((v) => !v)}
                  >
                    <Edit3 className="h-4 w-4" />
                    {isEditing ? "Voorbeeld" : "Bewerken"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      exportSummaryToPdf(activeSummary);
                      toast.success("PDF geëxporteerd.");
                    }}
                  >
                    <Download className="h-4 w-4" />
                    PDF Export
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="p-5 space-y-6">
                {isEditing ? (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="editSumTitle">Titel</Label>
                      <Input
                        id="editSumTitle"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="editSumContent">
                        Inhoud (Markdown ondersteund)
                      </Label>
                      <Textarea
                        id="editSumContent"
                        rows={14}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="font-mono text-xs"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsEditing(false)}
                      >
                        Annuleren
                      </Button>
                      <Button
                        type="button"
                        onClick={handleSaveEdit}
                        disabled={savingEdit}
                      >
                        {savingEdit ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4" />
                        )}
                        Opslaan
                      </Button>
                    </div>
                  </div>
                ) : activeSummary.format === "flashcards" &&
                  activeCards.length > 0 ? (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                        <Layers className="h-4 w-4 text-primary" />
                        Kaart {cardIndex + 1} van {activeCards.length}
                      </span>
                      <span>
                        {masteredCount} van {activeCards.length} beheerst
                      </span>
                    </div>

                    {currentCard && (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setFlipped((f) => !f)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setFlipped((f) => !f);
                          }
                        }}
                        className="min-h-[220px] rounded-2xl border-2 border-border bg-muted/40 p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:border-primary/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-primary mb-3">
                          {flipped ? "Antwoord" : "Vraag (klik om te draaien)"}
                        </span>
                        <p className="text-base sm:text-lg font-medium leading-relaxed max-w-lg">
                          {flipped ? currentCard.answer : currentCard.question}
                        </p>
                        <span className="mt-4 inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <RotateCw className="h-3.5 w-3.5" />
                          Draaien
                        </span>
                      </div>
                    )}

                    {currentCard && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={cardIndex === 0}
                            onClick={() => {
                              setCardIndex((i) => Math.max(0, i - 1));
                              setFlipped(false);
                            }}
                          >
                            <ChevronLeft className="h-4 w-4" />
                            Vorige
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={cardIndex >= activeCards.length - 1}
                            onClick={() => {
                              setCardIndex((i) =>
                                Math.min(activeCards.length - 1, i + 1)
                              );
                              setFlipped(false);
                            }}
                          >
                            Volgende
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>

                        <Button
                          type="button"
                          variant={currentCard.mastered ? "secondary" : "default"}
                          size="sm"
                          onClick={() => handleToggleMastered(currentCard)}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {currentCard.mastered
                            ? "Beheerst ✓"
                            : "Markeer als beheerst"}
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <MarkdownRenderer content={activeSummary.content_markdown} />
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

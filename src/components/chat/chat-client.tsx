"use client";

import * as React from "react";
import {
  BookOpen,
  Bot,
  FileUp,
  HelpCircle,
  Lightbulb,
  Loader2,
  MessageSquarePlus,
  MessageSquareText,
  Send,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import type {
  Chat,
  ChatMessage,
  ChatMode,
  Material,
  Subject,
} from "@/types/database";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { MarkdownRenderer } from "@/components/chat/markdown-renderer";
import { toast } from "sonner";

const MODES: Array<{
  id: ChatMode;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "normal", label: "Standaard", desc: "Heldere uitleg", icon: Sparkles },
  {
    id: "simple",
    label: "Leg simpel uit",
    desc: "Eenvoudige taal",
    icon: BookOpen,
  },
  {
    id: "example",
    label: "Geef een voorbeeld",
    desc: "Stapsgewijs uitgewerkt",
    icon: Lightbulb,
  },
  {
    id: "quiz",
    label: "Overhoor mij",
    desc: "Oefenvragen & feedback",
    icon: HelpCircle,
  },
];

export function ChatClient({
  initialChats,
  initialSubjects,
  initialMaterials,
}: {
  initialChats: Chat[];
  initialSubjects: Subject[];
  initialMaterials: Material[];
}) {
  const [chats, setChats] = React.useState<Chat[]>(initialChats);
  const [subjects] = React.useState<Subject[]>(initialSubjects);
  const [materials, setMaterials] = React.useState<Material[]>(initialMaterials);

  const [subjectFilter, setSubjectFilter] = React.useState<string>("all");
  const [activeChatId, setActiveChatId] = React.useState<string | null>(
    initialChats[0]?.id ?? null
  );
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = React.useState(false);

  const [mode, setMode] = React.useState<ChatMode>(
    initialChats[0]?.mode ?? "normal"
  );
  const [selectedMaterialIds, setSelectedMaterialIds] = React.useState<
    string[]
  >(initialChats[0]?.selected_material_ids ?? []);

  const [input, setInput] = React.useState("");
  const [streaming, setStreaming] = React.useState(false);
  const [streamingText, setStreamingText] = React.useState("");

  // Dialogs
  const [newChatOpen, setNewChatOpen] = React.useState(false);
  const [newChatTitle, setNewChatTitle] = React.useState("");
  const [newChatSubjectId, setNewChatSubjectId] = React.useState("");
  const [creatingChat, setCreatingChat] = React.useState(false);

  const [materialsModalOpen, setMaterialsModalOpen] = React.useState(false);
  const [quickPasteTitle, setQuickPasteTitle] = React.useState("");
  const [quickPasteText, setQuickPasteText] = React.useState("");
  const [savingMaterial, setSavingMaterial] = React.useState(false);
  const [quickFile, setQuickFile] = React.useState<File | null>(null);
  const [uploadingMaterial, setUploadingMaterial] = React.useState(false);

  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  const activeChat = chats.find((c) => c.id === activeChatId) ?? null;

  React.useEffect(() => {
    if (!activeChatId) {
      setMessages([]);
      return;
    }
    const chatObj = chats.find((c) => c.id === activeChatId);
    if (chatObj) {
      setMode(chatObj.mode);
      setSelectedMaterialIds(chatObj.selected_material_ids ?? []);
    }

    let cancelled = false;
    setLoadingMessages(true);
    fetch(`/api/chats/${activeChatId}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
      })
      .catch(() => {
        if (!cancelled) toast.error("Kon berichten niet laden.");
      })
      .finally(() => {
        if (!cancelled) setLoadingMessages(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeChatId]);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingText]);

  const filteredChats = React.useMemo(() => {
    if (subjectFilter === "all") return chats;
    if (subjectFilter === "none") return chats.filter((c) => !c.subject_id);
    return chats.filter((c) => c.subject_id === subjectFilter);
  }, [chats, subjectFilter]);

  async function handleCreateChat(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setCreatingChat(true);
    try {
      const res = await fetch("/api/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newChatTitle.trim() || "Nieuw gesprek",
          subject_id: newChatSubjectId || null,
          mode,
          selected_material_ids: selectedMaterialIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Kon gesprek niet starten");
      setChats((prev) => [data.chat, ...prev]);
      setActiveChatId(data.chat.id);
      setMessages([]);
      setNewChatTitle("");
      setNewChatOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Aanmaken mislukt.");
    } finally {
      setCreatingChat(false);
    }
  }

  async function handleDeleteChat(id: string) {
    try {
      const res = await fetch(`/api/chats/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Verwijderen mislukt");
      const remaining = chats.filter((c) => c.id !== id);
      setChats(remaining);
      if (activeChatId === id) {
        setActiveChatId(remaining[0]?.id ?? null);
      }
      toast.success("Gesprek verwijderd.");
    } catch {
      toast.error("Kon gesprek niet verwijderen.");
    }
  }

  async function updateChatSettings(
    nextMode: ChatMode,
    nextMaterials: string[]
  ) {
    setMode(nextMode);
    setSelectedMaterialIds(nextMaterials);
    if (!activeChatId) return;

    setChats((prev) =>
      prev.map((c) =>
        c.id === activeChatId
          ? { ...c, mode: nextMode, selected_material_ids: nextMaterials }
          : c
      )
    );

    await fetch(`/api/chats/${activeChatId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: nextMode,
        selected_material_ids: nextMaterials,
      }),
    }).catch(() => {});
  }

  async function handleQuickPasteMaterial(e: React.FormEvent) {
    e.preventDefault();
    if (!quickPasteTitle.trim() || quickPasteText.trim().length < 20) {
      toast.error("Vul een titel en minimaal 20 tekens lesstof in.");
      return;
    }
    setSavingMaterial(true);
    try {
      const res = await fetch("/api/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: quickPasteTitle.trim(),
          subject_id: activeChat?.subject_id ?? null,
          text: quickPasteText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Kon materiaal niet opslaan");
      setMaterials((prev) => [data.material, ...prev]);
      const nextIds = [...selectedMaterialIds, data.material.id].slice(0, 10);
      await updateChatSettings(mode, nextIds);
      setQuickPasteTitle("");
      setQuickPasteText("");
      toast.success("Lesmateriaal toegevoegd en geselecteerd als context.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Opslaan mislukt.");
    } finally {
      setSavingMaterial(false);
    }
  }

  async function handleQuickFileMaterial() {
    if (!quickFile) {
      toast.error("Kies eerst een bestand.");
      return;
    }
    if (quickFile.size > 20 * 1024 * 1024) {
      toast.error("Bestand is groter dan 20 MB.");
      return;
    }

    setUploadingMaterial(true);
    try {
      const formData = new FormData();
      formData.append("file", quickFile);
      formData.append(
        "title",
        quickFile.name.replace(/\.[^.]+$/, "")
      );
      if (activeChat?.subject_id) {
        formData.append("subject_id", activeChat.subject_id);
      }

      const res = await fetch("/api/materials", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Uploaden mislukt");
      }

      setMaterials((prev) => [data.material, ...prev]);
      const nextIds = [...selectedMaterialIds, data.material.id].slice(0, 10);
      await updateChatSettings(mode, nextIds);
      setQuickFile(null);
      toast.success("Bestand toegevoegd en geselecteerd als context.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Uploaden mislukt.");
    } finally {
      setUploadingMaterial(false);
    }
  }

  async function handleSendMessage(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || streaming) return;

    let targetChatId = activeChatId;

    // Auto-create chat if none selected yet
    if (!targetChatId) {
      try {
        const res = await fetch("/api/chats", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: trimmed.slice(0, 60),
            subject_id:
              subjectFilter !== "all" && subjectFilter !== "none"
                ? subjectFilter
                : null,
            mode,
            selected_material_ids: selectedMaterialIds,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Kon gesprek niet starten");
        setChats((prev) => [data.chat, ...prev]);
        setActiveChatId(data.chat.id);
        targetChatId = data.chat.id;
      } catch {
        toast.error("Kon geen nieuw gesprek aanmaken.");
        return;
      }
    }

    const tempUserMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      user_id: "",
      chat_id: targetChatId!,
      role: "user",
      content: trimmed,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempUserMsg]);
    setInput("");
    setStreaming(true);
    setStreamingText("");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chatId: targetChatId,
          message: trimmed,
          mode,
          selected_material_ids: selectedMaterialIds,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(
          errData.error || "De AI kon geen antwoord geven. Probeer opnieuw."
        );
      }

      if (!response.body) {
        throw new Error("Geen stream ontvangen van server.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";

        for (const block of lines) {
          const dataLine = block
            .split("\n")
            .find((l) => l.startsWith("data: "));
          if (!dataLine) continue;
          const jsonStr = dataLine.slice(6);
          try {
            const parsed = JSON.parse(jsonStr);
            if (parsed.error) {
              toast.error(parsed.error);
            } else if (typeof parsed.text === "string") {
              accumulated += parsed.text;
              setStreamingText(accumulated);
            }
          } catch {
            // ignore incomplete JSON chunk
          }
        }
      }

      if (accumulated) {
        const assistantMsg: ChatMessage = {
          id: `assistant-${Date.now()}`,
          user_id: "",
          chat_id: targetChatId!,
          role: "assistant",
          content: accumulated,
          created_at: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, assistantMsg]);
      }

      // Refresh chat title in list if it was auto-renamed
      setChats((prev) =>
        prev.map((c) =>
          c.id === targetChatId && c.title === "Nieuw gesprek"
            ? { ...c, title: trimmed.slice(0, 60) }
            : c
        )
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Fout bij verzenden van bericht."
      );
    } finally {
      setStreaming(false);
      setStreamingText("");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-12 h-[calc(100vh-10rem)] min-h-[560px]">
      {/* Left Sidebar: Saved Chats per Subject */}
      <Card className="lg:col-span-4 xl:col-span-3 flex flex-col overflow-hidden">
        <div className="p-3.5 border-b border-border space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-base font-bold">AI-Chatbot</h1>
            <Button
              type="button"
              size="sm"
              onClick={() => setNewChatOpen(true)}
            >
              <MessageSquarePlus className="h-4 w-4" />
              Nieuw
            </Button>
          </div>
          <Select
            aria-label="Filter gesprekken op vak"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="h-9 text-xs"
          >
            <option value="all">Alle vakken</option>
            <option value="none">Algemeen (zonder vak)</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredChats.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground space-y-2">
              <MessageSquareText className="h-6 w-6 mx-auto opacity-60" />
              <p>Nog geen gesprekken in deze selectie.</p>
            </div>
          ) : (
            filteredChats.map((chat) => {
              const active = chat.id === activeChatId;
              return (
                <div
                  key={chat.id}
                  className={cn(
                    "group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm transition-colors cursor-pointer",
                    active
                      ? "bg-secondary text-secondary-foreground font-medium"
                      : "hover:bg-muted/70 text-foreground"
                  )}
                  onClick={() => setActiveChatId(chat.id)}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs sm:text-sm">{chat.title}</p>
                    {chat.subject && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: chat.subject.color }}
                        />
                        {chat.subject.name}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteChat(chat.id);
                    }}
                    aria-label={`Verwijder gesprek ${chat.title}`}
                    className="opacity-70 md:opacity-0 md:group-hover:opacity-100 rounded p-1 text-muted-foreground hover:text-destructive cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </Card>

      {/* Main Chat Pane */}
      <Card className="lg:col-span-8 xl:col-span-9 flex flex-col overflow-hidden">
        {/* Top Controls: Modes & Material Context */}
        <div className="border-b border-border p-3.5 space-y-2.5 bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-sm truncate">
                {activeChat ? activeChat.title : "Start een gesprek"}
              </span>
              {activeChat?.subject && (
                <Badge variant="outline" className="gap-1">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: activeChat.subject.color }}
                  />
                  {activeChat.subject.name}
                </Badge>
              )}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMaterialsModalOpen(true)}
            >
              <FileUp className="h-4 w-4" />
              Lesmateriaal ({selectedMaterialIds.length})
            </Button>
          </div>

          {/* 4 AI Tutor Modes */}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="AI-modus">
            {MODES.map((m) => {
              const Icon = m.icon;
              const selected = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => updateChatSettings(m.id, selectedMaterialIds)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                  title={m.desc}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {loadingMessages ? (
            <div className="flex items-center justify-center h-full text-sm text-muted-foreground gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Gesprek laden...
            </div>
          ) : messages.length === 0 && !streamingText ? (
            <div className="flex flex-col items-center justify-center h-full text-center max-w-md mx-auto space-y-3 py-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
                <Bot className="h-6 w-6" />
              </div>
              <h2 className="text-base font-semibold">
                Stel een vraag over jouw lesstof
              </h2>
              <p className="text-sm text-muted-foreground">
                Kies een modus zoals <strong>Leg simpel uit</strong> of{" "}
                <strong>Overhoor mij</strong>, selecteer eventueel eigen
                lesmateriaal als context, en ontvang uitleg met wiskunde en
                codevoorbeelden.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {[
                  "Leg de kettingregel simpel uit met een voorbeeld.",
                  "Overhoor mij over hoofdstuk 1 van mijn lesmateriaal.",
                  "Geef een Python-voorbeeld van recursie.",
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setInput(prompt)}
                    className="rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs text-left hover:bg-muted transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex gap-3",
                      isUser ? "justify-end" : "justify-start"
                    )}
                  >
                    {!isUser && (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                        <Bot className="h-4 w-4" />
                      </div>
                    )}
                    <div
                      className={cn(
                        "max-w-[85%] rounded-2xl px-4 py-3 text-sm",
                        isUser
                          ? "bg-primary text-primary-foreground rounded-tr-sm"
                          : "bg-muted/70 text-foreground border border-border rounded-tl-sm"
                      )}
                    >
                      {isUser ? (
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      ) : (
                        <MarkdownRenderer content={msg.content} />
                      )}
                    </div>
                    {isUser && (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                        <User className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                );
              })}

              {streaming && (
                <div className="flex gap-3 justify-start">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-muted/70 border border-border px-4 py-3 text-sm">
                    {streamingText ? (
                      <MarkdownRenderer content={streamingText} />
                    ) : (
                      <span className="inline-flex items-center gap-2 text-muted-foreground">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Aan het nadenken...
                      </span>
                    )}
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Input Composer */}
        <form
          onSubmit={handleSendMessage}
          className="border-t border-border p-3 bg-card flex items-end gap-2"
        >
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            placeholder="Stel je vraag (Shift+Enter voor nieuwe regel)..."
            rows={2}
            className="min-h-[48px] max-h-36 resize-none"
            disabled={streaming}
          />
          <Button
            type="submit"
            disabled={streaming || !input.trim()}
            aria-label="Verstuur bericht"
            className="h-12 px-4 shrink-0"
          >
            {streaming ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      </Card>

      {/* New Chat Modal */}
      <Dialog
        open={newChatOpen}
        onOpenChange={setNewChatOpen}
        title="Nieuw gesprek starten"
      >
        <form onSubmit={handleCreateChat} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="chatTitle">Titel (optioneel)</Label>
            <Input
              id="chatTitle"
              value={newChatTitle}
              onChange={(e) => setNewChatTitle(e.target.value)}
              placeholder="Bijv. Uitleg kwadratische functies"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="chatSubject">Vak</Label>
            <Select
              id="chatSubject"
              value={newChatSubjectId}
              onChange={(e) => setNewChatSubjectId(e.target.value)}
            >
              <option value="">Algemeen (geen specifiek vak)</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setNewChatOpen(false)}
            >
              Annuleren
            </Button>
            <Button type="submit" disabled={creatingChat}>
              {creatingChat && <Loader2 className="h-4 w-4 animate-spin" />}
              Gesprek starten
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Material Context Selector Modal */}
      <Dialog
        open={materialsModalOpen}
        onOpenChange={setMaterialsModalOpen}
        title="Lesmateriaal als context"
        description="Selecteer eigen lesstof. De AI baseert antwoorden hierop en zegt het eerlijk als iets niet in je materiaal staat."
      >
        <div className="space-y-5">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Opgeslagen lesmateriaal ({materials.length})
            </h3>
            {materials.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Je hebt nog geen lesmateriaal opgeslagen. Plak hieronder tekst of
                upload bestanden via Samenvatter.
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {materials.map((mat) => {
                  const checked = selectedMaterialIds.includes(mat.id);
                  return (
                    <label
                      key={mat.id}
                      className="flex items-start gap-2.5 rounded-lg border border-border p-2.5 text-sm cursor-pointer hover:bg-muted/50"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          const next = checked
                            ? selectedMaterialIds.filter((id) => id !== mat.id)
                            : [...selectedMaterialIds, mat.id].slice(0, 10);
                          updateChatSettings(mode, next);
                        }}
                        className="mt-0.5 h-4 w-4 accent-primary"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium truncate">{mat.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {mat.source_type.toUpperCase()} •{" "}
                          {mat.extracted_text.length} tekens
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <form
            onSubmit={handleQuickPasteMaterial}
            className="border-t border-border pt-4 space-y-3"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Snel tekst toevoegen als lesstof
            </h3>
            <Input
              value={quickPasteTitle}
              onChange={(e) => setQuickPasteTitle(e.target.value)}
              placeholder="Titel, bijv. Biologie H3 Celdeling"
            />
            <Textarea
              value={quickPasteText}
              onChange={(e) => setQuickPasteText(e.target.value)}
              placeholder="Plak hier een stuk tekst uit je boek of aantekeningen..."
              rows={4}
            />
            <Button
              type="submit"
              size="sm"
              disabled={savingMaterial}
              className="w-full"
            >
              {savingMaterial && <Loader2 className="h-4 w-4 animate-spin" />}
              Opslaan en als context kiezen
            </Button>
          </form>

          <div className="border-t border-border pt-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Bestand toevoegen als lesstof
            </h3>
            <Input
              type="file"
              accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
              onChange={(e) => setQuickFile(e.target.files?.[0] ?? null)}
            />
            <Button
              type="button"
              size="sm"
              disabled={uploadingMaterial || !quickFile}
              className="w-full"
              onClick={handleQuickFileMaterial}
            >
              {uploadingMaterial && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Bestand uploaden en als context kiezen
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

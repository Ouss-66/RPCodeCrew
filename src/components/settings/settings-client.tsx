"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2, Save, ShieldAlert, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Locale, Profile } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { useLocale } from "@/components/providers";
import { toast } from "sonner";

export function SettingsClient({
  userEmail,
  initialProfile,
}: {
  userEmail: string;
  initialProfile: Profile | null;
}) {
  const router = useRouter();
  const { locale, setLocale } = useLocale();
  const [fullName, setFullName] = React.useState(initialProfile?.full_name ?? "");
  const [schoolLevel, setSchoolLevel] = React.useState(
    initialProfile?.school_level ?? ""
  );
  const [dailyHours, setDailyHours] = React.useState(
    String(initialProfile?.daily_study_hours ?? 2.5)
  );
  const [selectedLocale, setSelectedLocale] = React.useState<Locale>(
    initialProfile?.preferred_locale ?? locale
  );
  const [saving, setSaving] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const hoursNum = Number(dailyHours);
    if (Number.isNaN(hoursNum) || hoursNum < 0.5 || hoursNum > 14) {
      toast.error("Kies een aantal studie-uren per dag tussen 0,5 en 14.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Niet ingelogd");

      const { error } = await supabase
        .from("profiles")
        .upsert({
          id: user.id,
          full_name: fullName.trim(),
          school_level: schoolLevel.trim(),
          daily_study_hours: hoursNum,
          preferred_locale: selectedLocale,
        });

      if (error) throw error;
      setLocale(selectedLocale);
      toast.success("Instellingen opgeslagen.");
      router.refresh();
    } catch {
      toast.error("Opslaan mislukt. Probeer opnieuw.");
    } finally {
      setSaving(false);
    }
  }

  async function handleExportData() {
    setExporting(true);
    try {
      const res = await fetch("/api/account/export");
      if (!res.ok) throw new Error("Export mislukt");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ai-studymate-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Gegevensexport gedownload.");
    } catch {
      toast.error("Kon gegevens niet exporteren.");
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirmText.trim().toUpperCase() !== "VERWIJDER") {
      toast.error("Typ VERWIJDER ter bevestiging.");
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch("/api/account/delete", { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Verwijderen mislukt");
      }
      const supabase = createClient();
      await supabase.auth.signOut();
      toast.success("Je account en alle gegevens zijn definitief verwijderd.");
      router.push("/login");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Kon account niet verwijderen."
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Instellingen &amp; Privacy
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Beheer je profiel, dagelijkse studietijd, taalvoorkeur en AVG-rechten.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profiel &amp; Studievoorkeuren</CardTitle>
          <CardDescription>Ingelogd als {userEmail}</CardDescription>
        </CardHeader>
        <form onSubmit={handleSave}>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="fullName">Naam</Label>
              <Input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jouw naam"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="schoolLevel">Opleiding / Niveau</Label>
              <Input
                id="schoolLevel"
                value={schoolLevel}
                onChange={(e) => setSchoolLevel(e.target.value)}
                placeholder="Bijv. 5 vwo, hbo ICT"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="dailyHours">Beschikbare studie-uren per dag</Label>
                <Input
                  id="dailyHours"
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="14"
                  value={dailyHours}
                  onChange={(e) => setDailyHours(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="locale">Taal (i18n)</Label>
                <Select
                  id="locale"
                  value={selectedLocale}
                  onChange={(e) => setSelectedLocale(e.target.value as Locale)}
                >
                  <option value="nl">Nederlands (NL)</option>
                  <option value="en">English (EN)</option>
                </Select>
              </div>
            </div>

            <div className="pt-2">
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Opslaan
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-primary" />
            AVG / Privacy &amp; Gegevensbeheer
          </CardTitle>
          <CardDescription>
            Download een kopie van al jouw data of verwijder je account permanent.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleExportData}
            disabled={exporting}
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Exporteer mijn gegevens (JSON)
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => setDeleteDialogOpen(true)}
          >
            <Trash2 className="h-4 w-4" />
            Account &amp; data verwijderen
          </Button>
        </CardContent>
      </Card>

      <Dialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Account definitief verwijderen"
        description="Al je opdrachten, toetsen, planningen, chats, samenvattingen en geüploade bestanden worden onherroepelijk gewist."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="deleteConfirm">
              Typ <strong>VERWIJDER</strong> om te bevestigen:
            </Label>
            <Input
              id="deleteConfirm"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="VERWIJDER"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              Annuleren
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteAccount}
              disabled={deleting}
            >
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              Definitief verwijderen
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

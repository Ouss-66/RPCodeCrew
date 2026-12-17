"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, ShieldCheck, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useLocale } from "@/components/providers";
import { toast } from "sonner";

export default function RegisterPage() {
  const router = useRouter();
  const { t, locale } = useLocale();
  const [fullName, setFullName] = React.useState("");
  const [schoolLevel, setSchoolLevel] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [isMinor, setIsMinor] = React.useState(false);
  const [consentAccepted, setConsentAccepted] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [needsEmailConfirm, setNeedsEmailConfirm] = React.useState(false);
  const [resendLoading, setResendLoading] = React.useState(false);
  const [resendMsg, setResendMsg] = React.useState<string | null>(null);

  async function resendConfirmation() {
    setResendLoading(true);
    setResendMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      setResendMsg(
        error
          ? "De bevestigingsmail kon niet opnieuw worden verzonden."
          : "Er is een nieuwe bevestigingsmail verzonden."
      );
    } catch {
      setResendMsg("De bevestigingsmail kon niet opnieuw worden verzonden.");
    } finally {
      setResendLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (password.length < 8) {
      setErrorMsg("Gebruik een wachtwoord van minimaal 8 tekens.");
      return;
    }
    if (!consentAccepted) {
      setErrorMsg(
        "Bevestig eerst de leeftijdsvoorwaarde en het privacybeleid om door te gaan."
      );
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            full_name: fullName.trim(),
            school_level: schoolLevel.trim(),
            is_minor: isMinor,
            consent_accepted: true,
            preferred_locale: locale,
          },
        },
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      if (data.session) {
        // Also update school_level on profile if provided
        if (schoolLevel.trim() && data.user) {
          await supabase
            .from("profiles")
            .update({ school_level: schoolLevel.trim() })
            .eq("id", data.user.id);
        }
        toast.success("Account aangemaakt! Welkom bij AI StudyMate.");
        router.push("/");
        router.refresh();
      } else {
        setNeedsEmailConfirm(true);
      }
    } catch {
      setErrorMsg("Registreren mislukt. Probeer het later opnieuw.");
    } finally {
      setLoading(false);
    }
  }

  if (needsEmailConfirm) {
    return (
      <Card className="shadow-md">
        <CardHeader>
          <CardTitle className="text-xl">Bevestig je e-mailadres</CardTitle>
          <CardDescription>
            We hebben een bevestigingslink gestuurd naar{" "}
            <strong className="text-foreground">{email}</strong>. Klik op de link
            in je inbox om je account te activeren.
          </CardDescription>
        </CardHeader>
        <CardFooter className="flex flex-col gap-3">
          {resendMsg && (
            <p role="status" className="text-sm text-muted-foreground">
              {resendMsg}
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={resendLoading}
            onClick={resendConfirmation}
          >
            {resendLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : null}
            Nieuwe bevestigingsmail sturen
          </Button>
          <Link href="/login" className="w-full">
            <Button variant="outline" className="w-full">
              {t.auth.backToLogin}
            </Button>
          </Link>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="shadow-md">
      <CardHeader>
        <CardTitle className="text-2xl">{t.auth.registerTitle}</CardTitle>
        <CardDescription>{t.auth.registerSubtitle}</CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-200"
            >
              {errorMsg}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="fullName">{t.auth.fullName}</Label>
            <Input
              id="fullName"
              type="text"
              autoComplete="name"
              required
              placeholder="Sanne de Vries"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="schoolLevel">{t.auth.schoolLevel}</Label>
            <Input
              id="schoolLevel"
              type="text"
              placeholder="Bijv. 5 vwo, hbo ICT, mbo niveau 4"
              value={schoolLevel}
              onChange={(e) => setSchoolLevel(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">{t.auth.email}</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              placeholder="student@school.nl"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">{t.auth.password}</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                placeholder="Minimaal 8 tekens"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Wachtwoord verbergen" : "Wachtwoord tonen"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/50 p-3.5 space-y-2.5 text-xs">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
              <span>Privacy &amp; AVG voor scholieren en studenten</span>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              We bewaren alleen wat nodig is voor jouw studieplanning en AI-hulp.
              Je kunt al je gegevens op elk moment exporteren of volledig wissen.
            </p>
            <label className="flex items-start gap-2.5 cursor-pointer text-foreground">
              <input
                type="checkbox"
                checked={isMinor}
                onChange={(e) => setIsMinor(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
              />
              <span>{t.auth.isMinorLabel} (extra beschermde privacy-instelling)</span>
            </label>
            <label className="flex items-start gap-2.5 cursor-pointer text-foreground">
              <input
                type="checkbox"
                required
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
              />
              <span>
                {t.auth.consentLabel}{" "}
                <Link
                  href="/privacy"
                  className="font-medium text-primary hover:underline"
                >
                  {t.auth.privacyLink}
                </Link>
              </span>
            </label>
          </div>
        </CardContent>

        <CardFooter className="flex flex-col gap-3">
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            {t.auth.registerButton}
          </Button>
          <p className="text-sm text-center text-muted-foreground">
            {t.auth.hasAccount}{" "}
            <Link
              href="/login"
              className="font-medium text-primary hover:underline"
            >
              {t.auth.loginButton}
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}

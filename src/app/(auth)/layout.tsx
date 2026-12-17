import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="flex items-center justify-between px-6 py-4 border-b border-border bg-card/60 backdrop-blur">
        <Link href="/login" className="flex items-center gap-2.5 font-semibold">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </div>
          <span className="text-base tracking-tight">AI StudyMate</span>
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/privacy"
            className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            Privacy (AVG)
          </Link>
          <ThemeToggle compact />
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}

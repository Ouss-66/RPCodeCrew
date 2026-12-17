import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground p-4 sm:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link href="/">
          <Button variant="ghost" size="sm" className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Terug naar AI StudyMate
          </Button>
        </Link>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5 text-primary mb-2">
              <ShieldCheck className="h-6 w-6" />
              <span className="text-sm font-semibold uppercase tracking-wide">
                AVG &amp; Privacy
              </span>
            </div>
            <CardTitle className="text-2xl">
              Privacybeleid AI StudyMate (begrijpelijk uitgelegd)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 text-sm leading-relaxed text-muted-foreground">
            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">
                1. Welke gegevens bewaren we?
              </h2>
              <p>
                Alleen wat nodig is om jou te helpen studeren: je naam, e-mailadres,
                vakken, opdrachten, toetsen, studieblokken, geüpload lesmateriaal,
                samenvattingen en chatgesprekken. We verkopen nooit gegevens en tonen
                geen advertenties.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">
                2. Extra bescherming voor minderjarigen (&lt; 16 jaar)
              </h2>
              <p>
                Ben je jonger dan 16 jaar? Dan heb je volgens de AVG toestemming
                nodig van een ouder of voogd om een account aan te maken. We vragen
                om minimale profielgegevens en gebruiken geen tracking cookies of
                profilering voor marketing.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">
                3. Hoe werkt de AI-verwerking?
              </h2>
              <p>
                Vragen in de chatbot, samenvattingen en planningen worden uitsluitend
                via onze beveiligde server doorgestuurd naar de Google Gemini API.
                Jouw geüploade documenten zijn alleen zichtbaar voor jou (beveiligd
                met Row Level Security en privé-opslag).
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">
                4. Jouw rechten: bekijken, exporteren en wissen
              </h2>
              <p>
                Onder <strong>Instellingen &amp; Privacy</strong> kun je op elk moment
                al je opgeslagen gegevens downloaden als JSON-bestand of je account
                inclusief alle geüploade bestanden definitief verwijderen.
              </p>
            </section>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

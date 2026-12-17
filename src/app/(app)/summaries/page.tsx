import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SummariesPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>AI-Samenvatter</CardTitle>
        <CardDescription>Upload lesmateriaal en maak samenvattingen of flashcards.</CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        Deze module wordt in Fase 4 volledig uitgebouwd.
      </CardContent>
    </Card>
  );
}

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function PlanningPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Slimme Planning</CardTitle>
        <CardDescription>Laat AI je studieblokken en pauzes verdelen voor toetsen en deadlines.</CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        Deze module wordt in Fase 5 volledig uitgebouwd.
      </CardContent>
    </Card>
  );
}

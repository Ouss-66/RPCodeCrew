import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ProgressPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Voortgang</CardTitle>
        <CardDescription>Inzicht in afgeronde opdrachten, studie-uren en je streak.</CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        Deze module wordt in Fase 6 volledig uitgebouwd.
      </CardContent>
    </Card>
  );
}

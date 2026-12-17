import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AssignmentsPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Opdrachten</CardTitle>
        <CardDescription>Beheer al je schoolopdrachten, deadlines en prioriteiten.</CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        Deze module wordt in Fase 2 volledig uitgebouwd.
      </CardContent>
    </Card>
  );
}

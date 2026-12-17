import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ChatPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>AI-Chatbot</CardTitle>
        <CardDescription>Stel vragen over je lesstof per vak met streaming antwoorden.</CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        Deze module wordt in Fase 3 volledig uitgebouwd.
      </CardContent>
    </Card>
  );
}

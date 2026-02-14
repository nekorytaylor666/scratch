import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function ContentThemes({ themes }: { themes: string[] | null }) {
  if (!themes?.length) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Content Themes</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2">
          {themes.map((theme) => (
            <Badge key={theme} variant="secondary">
              #{theme}
            </Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

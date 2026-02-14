import { Loader2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface ProductBriefFormProps {
  onSubmit: (brief: {
    title: string;
    description: string;
    targetAudience?: string;
    category?: string;
  }) => void;
  isLoading: boolean;
}

export function ProductBriefForm({
  onSubmit,
  isLoading,
}: ProductBriefFormProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [category, setCategory] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!(title.trim() && description.trim())) {
      return;
    }
    onSubmit({
      title: title.trim(),
      description: description.trim(),
      targetAudience: targetAudience.trim() || undefined,
      category: category.trim() || undefined,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Product Brief</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="title">Product Title</Label>
            <Input
              disabled={isLoading}
              id="title"
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Organic Protein Powder"
              value={title}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              disabled={isLoading}
              id="description"
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your product, its key features, and what makes it unique..."
              rows={4}
              value={description}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="audience">Target Audience (optional)</Label>
              <Input
                disabled={isLoading}
                id="audience"
                onChange={(e) => setTargetAudience(e.target.value)}
                placeholder="e.g. Health-conscious millennials"
                value={targetAudience}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category">Category (optional)</Label>
              <Input
                disabled={isLoading}
                id="category"
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Health & Fitness"
                value={category}
              />
            </div>
          </div>
          <Button
            className="w-full"
            disabled={isLoading || !title.trim() || !description.trim()}
            type="submit"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Analyzing Fit...
              </>
            ) : (
              "Analyze Fit"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

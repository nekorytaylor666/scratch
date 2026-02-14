import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function TopHashtags({
  hashtags,
  posts,
}: {
  hashtags: string[] | null;
  posts: { hashtags: string[] }[] | null;
}) {
  if (!hashtags?.length) {
    return null;
  }

  // Count frequency from posts
  const frequency: Record<string, number> = {};
  if (posts) {
    for (const post of posts) {
      for (const tag of post.hashtags) {
        frequency[tag] = (frequency[tag] ?? 0) + 1;
      }
    }
  }

  const data = hashtags.slice(0, 10).map((tag) => ({
    tag: `#${tag}`,
    count: frequency[tag] ?? 1,
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Top Hashtags</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer height={250} width="100%">
          <BarChart data={data} layout="vertical">
            <XAxis fontSize={12} type="number" />
            <YAxis dataKey="tag" fontSize={11} type="category" width={120} />
            <Tooltip />
            <Bar
              dataKey="count"
              fill="hsl(var(--chart-3, 280 65% 60%))"
              name="Uses"
              radius={[0, 4, 4, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Post {
  caption: string;
  likes: number;
  comments: number;
  timestamp: string;
  hashtags: string[];
}

export function EngagementChart({ posts }: { posts: Post[] }) {
  const data = [...posts].reverse().map((post, i) => ({
    name: `Post ${i + 1}`,
    likes: post.likes,
    comments: post.comments,
    date: new Date(post.timestamp).toLocaleDateString(),
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Post Engagement (Last {posts.length} Posts)</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer height={300} width="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" fontSize={12} />
            <YAxis fontSize={12} />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!(active && payload?.length)) {
                  return null;
                }
                return (
                  <div className="rounded border bg-popover p-2 text-popover-foreground text-xs shadow-md">
                    <p className="font-medium">{label}</p>
                    {payload.map((entry) => (
                      <p key={entry.name}>
                        {entry.name}: {entry.value?.toLocaleString()}
                      </p>
                    ))}
                  </div>
                );
              }}
            />
            <Bar
              dataKey="likes"
              fill="hsl(var(--chart-1, 220 70% 50%))"
              name="Likes"
              radius={[2, 2, 0, 0]}
            />
            <Bar
              dataKey="comments"
              fill="hsl(var(--chart-2, 160 60% 45%))"
              name="Comments"
              radius={[2, 2, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

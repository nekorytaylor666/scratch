import { Loader2, Search } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const AT_PREFIX = /^@/;

export function UsernameSearchForm({
  onSearch,
  isLoading,
}: {
  onSearch: (username: string) => void;
  isLoading: boolean;
}) {
  const [username, setUsername] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = username.trim().replace(AT_PREFIX, "");
    if (trimmed) {
      onSearch(trimmed);
    }
  };

  return (
    <form className="flex gap-2" onSubmit={handleSubmit}>
      <div className="relative flex-1">
        <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          disabled={isLoading}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Enter Instagram username..."
          value={username}
        />
      </div>
      <Button disabled={isLoading || !username.trim()} type="submit">
        {isLoading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Scraping...
          </>
        ) : (
          "Analyze"
        )}
      </Button>
    </form>
  );
}

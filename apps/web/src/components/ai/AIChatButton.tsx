import { useState } from "react";
import { Bot } from "lucide-react";
import { AIChatDialog } from "./AIChatDialog";

interface Props {
  currentCourse?: Record<string, unknown> | null;
  username?: string;
}

export function AIChatButton({ currentCourse, username }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(!open)}
        className="fixed bottom-6 right-6 z-50 flex items-center justify-center rounded-full bg-primary/70 p-3 text-primary-foreground shadow-lg hover:bg-primary/90 transition-all hover:scale-105 active:scale-95 backdrop-blur-sm"
        title="Rocky"
      >
        <Bot className="h-5 w-5" />
      </button>
      <AIChatDialog open={open} onClose={() => setOpen(false)} currentCourse={currentCourse} username={username} />
    </>
  );
}

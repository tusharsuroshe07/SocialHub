"use client";

import * as React from "react";
import { Check, Link2 } from "lucide-react";
import { toast } from "sonner";

interface CopyLinkButtonProps {
  postId: string;
}

/** Copies the canonical `/p/[id]` URL to the clipboard with brief visual check feedback. */
export function CopyLinkButton({ postId }: CopyLinkButtonProps) {
  const [copied, setCopied] = React.useState(false);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    const url = `${window.location.origin}/p/${postId}`;

    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Fallback for browsers/contexts where the async Clipboard API is unavailable.
      try {
        const input = document.createElement("textarea");
        input.value = url;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      } catch {
        toast.error("Could not copy link. Please copy it from the address bar.");
        return;
      }
    }

    setCopied(true);
    toast.success("Link copied to clipboard");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? "Link copied" : "Copy post link"}
      title={copied ? "Copied!" : "Copy link"}
      className="cursor-pointer text-foreground transition-transform active:scale-90 hover:opacity-70"
    >
      {copied ? (
        <Check className="size-5 text-emerald-500" />
      ) : (
        <Link2 className="size-6" />
      )}
    </button>
  );
}

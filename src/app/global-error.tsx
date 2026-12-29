"use client";

/**
 * Root-level error boundary required when a crash happens inside `app/layout.tsx`.
 * Next.js requires `global-error.tsx` to render its own <html> and <body> tags.
 */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center text-foreground">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/social-hub-logo.png"
          alt="Social Hub"
          className="mb-6 h-24 w-auto rounded-2xl border border-white/10"
        />
        <h2 className="text-xl font-semibold">Something went wrong</h2>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          A critical error occurred while loading Social Hub.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-5 rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background"
        >
          Try again
        </button>
      </body>
    </html>
  );
}

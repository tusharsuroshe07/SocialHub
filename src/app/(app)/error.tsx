"use client";

import { ErrorState } from "@/components/shared/ErrorState";

interface ErrorBoundaryProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function AppError({ reset }: ErrorBoundaryProps) {
  return (
    <div className="mx-auto max-w-lg py-12">
      <ErrorState
        title="Something went wrong"
        description="We ran into an unexpected problem loading this page. Try again in a moment."
        onRetry={reset}
      />
    </div>
  );
}

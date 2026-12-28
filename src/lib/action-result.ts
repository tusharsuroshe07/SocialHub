/**
 * Uniform return type for Server Actions.
 * Returning structured errors lets forms display friendly inline messages
 * instead of crashing with uncaught exceptions across the client/server boundary.
 */
export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

/** Helper to construct a typed success result. */
export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

/** Helper to construct a failure result with optional per-field validation errors. */
export function fail(
  error: string,
  fieldErrors?: Record<string, string[]>
): ActionResult<never> {
  return fieldErrors ? { ok: false, error, fieldErrors } : { ok: false, error };
}

/**
 * Converts Zod validation issues into `{ fieldName: ["error message"] }`
 * so React Hook Form can map each server error back to its matching input.
 */
export function zodFieldErrors(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>
): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.join(".") || "_form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = [];
    }
    fieldErrors[key].push(issue.message);
  }
  return fieldErrors;
}

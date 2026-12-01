/**
 * A `catch` binding has type `unknown`, so the message is only readable once the value is known to
 * be an Error. Anything thrown that is not one is stringified instead.
 */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

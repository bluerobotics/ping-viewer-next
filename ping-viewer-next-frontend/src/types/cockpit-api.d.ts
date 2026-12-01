/**
 * `@bluerobotics/cockpit-api` declares `types/index.d.ts` in its package.json but does not ship it,
 * so only the API this project calls is described here.
 */
declare module '@bluerobotics/cockpit-api' {
  /** Receives the variable's current value right away, if it has one, and again on every change. */
  export function listenToDatalakeVariable(
    variableId: string,
    callback: (value: string) => void,
    maxRateHz?: number
  ): void;

  export function listenToDatalakeVariables(
    variables: Record<string, (value: string) => void>,
    maxRateHz?: number
  ): void;
}

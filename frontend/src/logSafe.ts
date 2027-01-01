/**
 * One-line rendering of a value that came from the WebSocket, so it cannot forge
 * extra console lines or inject terminal control codes (CodeQL js/log-injection).
 *
 * @example logSafe('a\nb') // -> 'a b'
 */
export function logSafe(value: unknown): string {
  const text = value instanceof Error ? value.stack ?? value.message
    : typeof value === 'string' ? value
    : JSON.stringify(value)
  // The explicit \n|\r replace is the form CodeQL recognizes as a sanitizer.
  return String(text).replace(/\n|\r/g, ' ').replace(/[\x00-\x1f\x7f-\x9f]/g, ' ')
}

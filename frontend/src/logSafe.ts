/**
 * One-line rendering of a value that came from the WebSocket, so it cannot forge
 * extra console lines or inject terminal control codes (CodeQL js/log-injection).
 *
 * @example logSafe('a\nb') // -> 'ab'
 */
export function logSafe(value: unknown): string {
  const text = value instanceof Error ? value.stack ?? value.message
    : typeof value === 'string' ? value
    : JSON.stringify(value)
  // CodeQL only recognizes the sanitizer when newlines are replaced with ''.
  return String(text).replace(/\n|\r/g, '').replace(/[\x00-\x1f\x7f-\x9f]/g, ' ')
}

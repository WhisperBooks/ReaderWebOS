// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// The reader's log: kept in memory (the page keeps no files), written to
// the console too (LG's inspector shows it), sent to a computer line by
// line as it grows (LogSend.ts; tools/logcatch.js there). Its first line
// says which version ran.

/** When the page began, ms. */
const STARTED = Date.now();
/** The most lines kept (the oldest go first). */
const LINES_MOST = 3000;
/** The lines kept. */
const lines: string[] = [];
/** How many of the oldest lines are no longer kept. */
let dropped = 0;
/** Told when a line is added. */
const listeners: (() => void)[] = [];

/**
 * What somebody else said, made safe to show and to log: ONE line (a
 * control character is a blank), of 80 characters at most.
 * @param text what the other end said.
 * @returns the line.
 */
export function tidy(text: unknown): string {
  let out = '';
  const from = typeof text === 'string' ? text : text === undefined || text === null ? '' : String(text);
  for (let i = 0; i < from.length && out.length < 80; i++) {
    const c = from.charCodeAt(i);
    out += c < 32 || c === 127 ? ' ' : from.charAt(i);
  }
  return out.trim();
}

/**
 * Adds a line: the seconds since the start, then the text.
 * @param text the line.
 */
export function log(text: string): void {
  const t = Date.now() - STARTED;
  const stamp = Math.floor(t / 1000) + '.' + ('00' + (t % 1000)).slice(-3);
  const line = ('       ' + stamp).slice(-9) + '  ' + text;
  lines.push(line);
  if (lines.length > LINES_MOST) {
    lines.shift();
    dropped++;
  }
  console.log(line);
  listeners.forEach((fn) => fn());
}

/**
 * The whole log as one text.
 * @returns the text.
 */
export function logText(): string {
  return lines.join('\n') + '\n';
}

/**
 * The last lines of the log.
 * @param count how many.
 * @returns the lines, the oldest first.
 */
export function lastLines(count: number): string[] {
  return lines.slice(Math.max(0, lines.length - count));
}

/**
 * How many lines the log has had so far (those no longer kept too).
 * @returns the count.
 */
export function lineCount(): number {
  return dropped + lines.length;
}

/**
 * The lines from one on, counted from the log's first.
 * @param from the first line wanted (0 = the log's first).
 * @returns those of them still kept.
 */
export function linesFrom(from: number): string[] {
  return lines.slice(Math.max(0, from - dropped));
}

/**
 * Names somebody to tell when a line is added.
 * @param fn called at each line.
 */
export function onLogLine(fn: () => void): void {
  listeners.push(fn);
}

// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// ReaderVega's Slice.ts as it is.

/**
 * Long work done in slices: the JavaScript thread given back every
 * SLICE_MS, so the screen and the remote stay alive (a web page has ONE thread:
 * while a book's package is inflated and read, the arrows must still move
 * the choice). A loop calls due() often (it is cheap) and awaits
 * pause() when it says so.
 */

/** The longest stretch of work without giving the thread back, ms. */
const SLICE_MS = 40;

/** One piece of long work's clock. */
export class Slicer {
  /** When this slice ends (ms). */
  private until = Date.now() + SLICE_MS;
  /** Calls since the clock was last read. */
  private calls = 0;
  /** Times the thread was given back. */
  pauses = 0;

  /**
   * Whether this slice is over (the clock read every 64 calls).
   * @returns it is - await pause().
   */
  due(): boolean {
    if (++this.calls < 64) {
      return false;
    }
    this.calls = 0;
    return Date.now() >= this.until;
  }

  /**
   * Whether this slice is over, the clock read now (for a loop whose steps
   * are large - a chunk of text, not a symbol).
   * @returns it is - await pause().
   */
  dueNow(): boolean {
    this.calls = 0;
    return Date.now() >= this.until;
  }

  /** Gives the thread back, then starts a new slice. */
  async pause(): Promise<void> {
    this.pauses++;
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    this.until = Date.now() + SLICE_MS;
  }
}

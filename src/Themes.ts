// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// THE THEMES (zip 31 - the third stage of the owner's 16:16 "the remaining
// menu items from ui-design.md"): Settings > Look and Feel > Theme, as
// every reader has it (Epubunum's notes/ui-design.md 3b2). The themes are
// src/reader-themes.json - A COPY OF EPUBUNUM'S notes/reader-themes.json,
// generated there by tools/gen_reader_themes.py: never edited here; copied
// again when its revision changes (its "revision" is logged).
//
// A theme is a colour for each role - page, text, wordLit, sentenceLit,
// note, link, menu, menuChosen, accent, coverFrame (and three this reader
// has no use for yet: wordLitLearning, panel, panelText, learnBar) - and
// how the word and the sentence read are marked. Applied as CSS custom
// properties on the page's root (--page, --text ...; reader.css draws with
// them) and classes for the marks (word-fill / word-box / word-fillBox,
// sentence-fill / sentence-underline / sentence-none) and dark / light.
//
// The rows: the 9 themes, then System (Light or Dark as the device says -
// the engine's prefers-color-scheme). The first start's theme: Dark (the
// readers' look before themes - and this reader's page's colours already).
// Kept ("readerTheme"). User-Defined and Modify Theme Colours: zip 32.

import data from './reader-themes.json';
import {log} from './Log';

/** A theme as reader-themes.json has it (the roles' colours as RRGGBB). */
interface Theme {
  id: string;
  name: string;
  dark: boolean;
  wordMark: string;
  sentenceMark: string;
  [role: string]: string | boolean;
}

/** The roles this reader draws with, and the CSS custom property of each. */
const ROLES = ['page', 'text', 'wordLit', 'sentenceLit', 'note', 'link', 'menu', 'menuChosen', 'accent', 'coverFrame'];
/** The name the theme is kept under. */
const KEY = 'readerTheme';
/** The themes, in the row's order. */
const THEMES = (data as unknown as {themes: Theme[]}).themes;
/** The row's values: the themes' names, then System. */
const NAMES = THEMES.map((t) => t.name).concat(['System']);

/** The theme chosen (a name of NAMES; null = not read yet). */
let chosen: string | null = null;
/** Who is told when the theme changes. */
const listeners: (() => void)[] = [];

/**
 * The theme chosen.
 * @returns its name ('Dark' unless set).
 */
export function themeName(): string {
  if (chosen === null) {
    chosen = 'Dark';
    try {
      const kept = window.localStorage.getItem(KEY);
      if (kept && NAMES.indexOf(kept) >= 0) {
        chosen = kept;
      }
    } catch (e) {
      // (no storage: Dark)
    }
  }
  return chosen;
}

/**
 * The theme drawn now: System is Light or Dark as the device says.
 * @returns the theme.
 */
function drawn(): Theme {
  let name = themeName();
  if (name === 'System') {
    let dark = true;
    try {
      dark = !window.matchMedia || !window.matchMedia('(prefers-color-scheme: light)').matches;
    } catch (e) {
      // (not known: Dark)
    }
    name = dark ? 'Dark' : 'Light';
  }
  return THEMES.filter((t) => t.name === name)[0] || THEMES.filter((t) => t.id === 'DARK')[0] || THEMES[0];
}

/**
 * Draws the theme: its roles' colours as the root's custom properties, its
 * marks and darkness as the root's classes.
 */
export function applyTheme(): void {
  const t = drawn();
  const root = document.documentElement;
  for (const role of ROLES) {
    const v = t[role];
    if (typeof v === 'string' && /^[0-9A-Fa-f]{6}$/.test(v)) {
      root.style.setProperty('--' + role, '#' + v);
    }
  }
  // (two of this reader's own, from the theme's: the titles', the clock's,
  // the frames' colour - the cover frame's on a dark theme, as the amber
  // before themes; the accent's on a light one, where a yellow would not
  // be seen - and the lit word's words: on a dark theme the titles' colour
  // where it reads on the word's fill (4.5 to 1: the gold on amber before
  // themes), else the text's)
  const page = String(t.page);
  const head = t.dark ? String(t.coverFrame) : String(t.accent);
  root.style.setProperty('--head', '#' + head);
  const fill = t.wordMark === 'box' ? page : String(t.wordLit);
  root.style.setProperty('--litText', '#' + (t.dark && contrast(head, fill) >= 4.5 ? head : String(t.text)));
  const keep = root.className.split(/\s+/).filter((c) => c && !/^(word-|sentence-|theme-)/.test(c));
  keep.push('word-' + t.wordMark, 'sentence-' + t.sentenceMark, t.dark ? 'theme-dark' : 'theme-light');
  root.className = keep.join(' ');
}

/**
 * How bright a colour looks (WCAG's relative luminance).
 * @param hex RRGGBB.
 * @returns 0 (black) .. 1 (white).
 */
function luminance(hex: string): number {
  let sum = 0;
  const weights = [0.2126, 0.7152, 0.0722];
  for (let i = 0; i < 3; i++) {
    const c = parseInt(hex.substr(i * 2, 2), 16) / 255;
    sum += weights[i] * (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  }
  return sum;
}

/**
 * Two colours' contrast (WCAG's).
 * @param a RRGGBB.
 * @param b RRGGBB.
 * @returns 1 .. 21.
 */
function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Steps Theme (Left / Right on its row, no wrap), keeps it, draws it.
 * @param by -1 or 1.
 * @returns the theme's name now.
 */
export function stepTheme(by: number): string {
  const at = NAMES.indexOf(themeName());
  const next = NAMES[Math.max(0, Math.min(NAMES.length - 1, at + (by > 0 ? 1 : -1)))];
  if (next !== chosen) {
    chosen = next;
    try {
      window.localStorage.setItem(KEY, next);
    } catch (e) {
      // (not kept: this run only)
    }
    log('theme: ' + next + (next === 'System' ? ' (' + drawn().name + ')' : ''));
    applyTheme();
    listeners.forEach((fn) => fn());
  }
  return next;
}

/**
 * The themes' revision (reader-themes.json's), for the log.
 * @returns it.
 */
export function themesRevision(): number {
  return Number((data as unknown as {revision: number}).revision) || 0;
}

/**
 * Asks to be told when the theme changes.
 * @param fn the listener.
 */
export function onTheme(fn: () => void): void {
  listeners.push(fn);
}

export interface OrderedListMatch {
  kind: "ordered";
  indent: string;
  number: number;
  delimiter: "." | ")";
  space: string;
  content: string;
  prefix: string;
}

export interface UnorderedListMatch {
  kind: "unordered";
  indent: string;
  marker: "-" | "*";
  space: string;
  content: string;
  prefix: string;
}

export type ListLineMatch = OrderedListMatch | UnorderedListMatch;

export type ShiftEnterAction =
  | { kind: "none" }
  | { kind: "continue"; nextPrefix: string; currentLineIndentToAdd: string }
  | { kind: "exit"; deleteLength: number };

export const DEFAULT_LIST_INDENT = "  ";

const ORDERED_LIST_LINE_RE = /^([ \t]*)(\d+)([.)])([ \t]+)(.*)$/;
const UNORDERED_LIST_LINE_RE = /^([ \t]*)([-*])([ \t]+)(.*)$/;
const UNINDENTED_ORDERED_PREFIX_RE = /^(\d+)([.)]) $/;
const UNINDENTED_UNORDERED_PREFIX_RE = /^([-*]) $/;

/**
 * Returns the indent to prepend when the user just typed a space to complete
 * an unindented list marker such as `"1. "`, `"1) "`, `"- "`, or `"* "`.
 */
export function computeSpaceInputIndent(
  lineBeforeCaret: string,
  options: { defaultIndent?: string } = {},
): string | null {
  const ordered = UNINDENTED_ORDERED_PREFIX_RE.exec(lineBeforeCaret);
  if (ordered) {
    const number = Number.parseInt(ordered[1]!, 10);
    if (!Number.isSafeInteger(number) || !Number.isSafeInteger(number + 1)) {
      return null;
    }
    return options.defaultIndent ?? DEFAULT_LIST_INDENT;
  }

  if (UNINDENTED_UNORDERED_PREFIX_RE.test(lineBeforeCaret)) {
    return options.defaultIndent ?? DEFAULT_LIST_INDENT;
  }

  return null;
}

/**
 * Parses a single line up to the caret as a Markdown-style ordered or unordered list item.
 */
export function matchListLine(lineBeforeCaret: string): ListLineMatch | null {
  const ordered = ORDERED_LIST_LINE_RE.exec(lineBeforeCaret);
  if (ordered) {
    const [, indent, digits, delimiter, space, content] = ordered;
    const number = Number.parseInt(digits, 10);
    if (!Number.isSafeInteger(number) || !Number.isSafeInteger(number + 1)) {
      return null;
    }

    return {
      kind: "ordered",
      indent,
      number,
      delimiter: delimiter as "." | ")",
      space,
      content,
      prefix: `${indent}${digits}${delimiter}${space}`,
    };
  }

  const unordered = UNORDERED_LIST_LINE_RE.exec(lineBeforeCaret);
  if (unordered) {
    const [, indent, marker, space, content] = unordered;
    return {
      kind: "unordered",
      indent,
      marker: marker as "-" | "*",
      space,
      content,
      prefix: `${indent}${marker}${space}`,
    };
  }

  return null;
}

/** Backwards-compatible alias for ordered-list matching. */
export function matchOrderedListLine(lineBeforeCaret: string): OrderedListMatch | null {
  const match = matchListLine(lineBeforeCaret);
  return match?.kind === "ordered" ? match : null;
}

/**
 * Decides what should happen when the user presses Shift+Enter on a line.
 *
 * - `"1. aaaa"` (no indent yet) -> indent current line with `"  "` and continue with `"  2. "`
 * - `"  1. aaaa"` (already indented) -> keep indent and continue with `"  2. "`
 * - `"- aaaa"` / `"* aaaa"` (no indent yet) -> indent current line with `"  "` and continue with `"  - "` / `"  * "`
 * - `"  - aaaa"` / `"  * aaaa"` -> keep indent and continue with `"  - "` / `"  * "`
 * - `"  2. "` / `"  - "` (empty item, nothing after caret on the same line) -> exit list by deleting prefix
 * - Non-list line -> no action
 */
export function computeShiftEnterAction(
  lineBeforeCaret: string,
  lineAfterCaret: string,
  options: { exitOnEmptyItem?: boolean; defaultIndent?: string } = {},
): ShiftEnterAction {
  const match = matchListLine(lineBeforeCaret);
  if (!match) return { kind: "none" };

  const hasContentBeforeCaret = match.content.trim().length > 0;
  const hasContentAfterCaret = lineAfterCaret.trim().length > 0;

  if (!hasContentBeforeCaret && !hasContentAfterCaret) {
    if (options.exitOnEmptyItem === false) {
      return { kind: "none" };
    }
    return { kind: "exit", deleteLength: lineBeforeCaret.length };
  }

  if (!hasContentBeforeCaret && hasContentAfterCaret) {
    // Caret is right after "1. " or "- " while text exists after it (e.g. "- |aaaa").
    // Avoid deleting the prefix or duplicating the marker.
    return { kind: "none" };
  }

  const defaultIndent = options.defaultIndent ?? DEFAULT_LIST_INDENT;
  const currentLineIndentToAdd = match.indent.length === 0 ? defaultIndent : "";
  const effectiveIndent = match.indent.length === 0 ? defaultIndent : match.indent;

  const nextPrefix =
    match.kind === "ordered"
      ? `${effectiveIndent}${match.number + 1}${match.delimiter}${match.space}`
      : `${effectiveIndent}${match.marker}${match.space}`;

  return { kind: "continue", nextPrefix, currentLineIndentToAdd };
}

/**
 * Extracts the current line's text before and after a character offset.
 */
export function getLineAroundOffset(
  text: string,
  offset: number,
): { lineBeforeCaret: string; lineAfterCaret: string; lineStart: number } {
  const safeOffset = Math.max(0, Math.min(offset, text.length));
  const lastNewline = text.lastIndexOf("\n", safeOffset - 1);
  const lineStart = lastNewline === -1 ? 0 : lastNewline + 1;
  const nextNewline = text.indexOf("\n", safeOffset);
  const lineEnd = nextNewline === -1 ? text.length : nextNewline;

  return {
    lineBeforeCaret: text.slice(lineStart, safeOffset),
    lineAfterCaret: text.slice(safeOffset, lineEnd),
    lineStart,
  };
}

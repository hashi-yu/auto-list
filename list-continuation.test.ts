import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeShiftEnterAction,
  computeSpaceInputIndent,
  getLineAroundOffset,
  matchListLine,
  matchOrderedListLine,
} from "./list-continuation.ts";

describe("matchListLine", () => {
  it("matches a standard numbered list item", () => {
    const match = matchOrderedListLine("1. aaaa");
    assert.deepEqual(match, {
      kind: "ordered",
      indent: "",
      number: 1,
      delimiter: ".",
      space: " ",
      content: "aaaa",
      prefix: "1. ",
    });
  });

  it("preserves indentation, multi-digit numbers, and parenthesis delimiter", () => {
    const match = matchOrderedListLine("  10) hello world");
    assert.deepEqual(match, {
      kind: "ordered",
      indent: "  ",
      number: 10,
      delimiter: ")",
      space: " ",
      content: "hello world",
      prefix: "  10) ",
    });
  });

  it("matches unordered list items with - and *", () => {
    assert.deepEqual(matchListLine("- item"), {
      kind: "unordered",
      indent: "",
      marker: "-",
      space: " ",
      content: "item",
      prefix: "- ",
    });
    assert.deepEqual(matchListLine("  * nested"), {
      kind: "unordered",
      indent: "  ",
      marker: "*",
      space: " ",
      content: "nested",
      prefix: "  * ",
    });
  });

  it("ignores lines without whitespace after the delimiter or horizontal rules", () => {
    assert.equal(matchListLine("1.aaaa"), null);
    assert.equal(matchListLine("v1.0 release"), null);
    assert.equal(matchListLine("-aaaa"), null);
    assert.equal(matchListLine("*bold*"), null);
    assert.equal(matchListLine("--- "), null);
    assert.equal(matchListLine("plain text"), null);
  });
});

describe("computeShiftEnterAction", () => {
  it("indents 1. aaaa with two spaces and continues with '  2. '", () => {
    assert.deepEqual(computeShiftEnterAction("1. aaaa", ""), {
      kind: "continue",
      currentLineIndentToAdd: "  ",
      nextPrefix: "  2. ",
    });
  });

  it("keeps existing indentation without adding extra spaces", () => {
    assert.deepEqual(computeShiftEnterAction("  9. item nine", ""), {
      kind: "continue",
      currentLineIndentToAdd: "",
      nextPrefix: "  10. ",
    });
  });

  it("indents and continues unordered list items (- and *)", () => {
    assert.deepEqual(computeShiftEnterAction("- first", ""), {
      kind: "continue",
      currentLineIndentToAdd: "  ",
      nextPrefix: "  - ",
    });
    assert.deepEqual(computeShiftEnterAction("  - second", ""), {
      kind: "continue",
      currentLineIndentToAdd: "",
      nextPrefix: "  - ",
    });
    assert.deepEqual(computeShiftEnterAction("* star item", ""), {
      kind: "continue",
      currentLineIndentToAdd: "  ",
      nextPrefix: "  * ",
    });
  });

  it("continues and indents when splitting a non-empty item mid-line", () => {
    assert.deepEqual(computeShiftEnterAction("1. aaa", "bbb"), {
      kind: "continue",
      currentLineIndentToAdd: "  ",
      nextPrefix: "  2. ",
    });
    assert.deepEqual(computeShiftEnterAction("  - aaa", "bbb"), {
      kind: "continue",
      currentLineIndentToAdd: "",
      nextPrefix: "  - ",
    });
  });

  it("exits an empty list item (including indent) by default", () => {
    assert.deepEqual(computeShiftEnterAction("  2. ", ""), {
      kind: "exit",
      deleteLength: 5,
    });
    assert.deepEqual(computeShiftEnterAction("  - ", ""), {
      kind: "exit",
      deleteLength: 4,
    });
    assert.deepEqual(computeShiftEnterAction("  * ", ""), {
      kind: "exit",
      deleteLength: 4,
    });
  });

  it("does not exit an empty item when exitOnEmptyItem is false", () => {
    assert.deepEqual(
      computeShiftEnterAction("  2. ", "", { exitOnEmptyItem: false }),
      { kind: "none" },
    );
    assert.deepEqual(
      computeShiftEnterAction("  - ", "", { exitOnEmptyItem: false }),
      { kind: "none" },
    );
  });

  it("does nothing when caret is right after prefix with content after it", () => {
    assert.deepEqual(computeShiftEnterAction("1. ", "aaaa"), {
      kind: "none",
    });
    assert.deepEqual(computeShiftEnterAction("  - ", "aaaa"), {
      kind: "none",
    });
  });

  it("does nothing on ordinary text", () => {
    assert.deepEqual(computeShiftEnterAction("hello", ""), {
      kind: "none",
    });
  });
});

describe("computeSpaceInputIndent", () => {
  it("indents as soon as '1. ', '1) ', '- ', or '* ' is typed at the start of a line", () => {
    assert.equal(computeSpaceInputIndent("1. "), "  ");
    assert.equal(computeSpaceInputIndent("12) "), "  ");
    assert.equal(computeSpaceInputIndent("- "), "  ");
    assert.equal(computeSpaceInputIndent("* "), "  ");
  });

  it("does not indent lines that are already indented or have trailing content", () => {
    assert.equal(computeSpaceInputIndent("  1. "), null);
    assert.equal(computeSpaceInputIndent("  - "), null);
    assert.equal(computeSpaceInputIndent("  * "), null);
    assert.equal(computeSpaceInputIndent("1. aaaa "), null);
    assert.equal(computeSpaceInputIndent("- aaaa "), null);
    assert.equal(computeSpaceInputIndent("--- "), null);
    assert.equal(computeSpaceInputIndent("hello "), null);
  });
});

describe("getLineAroundOffset", () => {
  it("extracts the active line in multiline text", () => {
    const text = "intro\n1. aaaa\nnext";
    const offset = "intro\n1. aaaa".length;
    assert.deepEqual(getLineAroundOffset(text, offset), {
      lineBeforeCaret: "1. aaaa",
      lineAfterCaret: "",
      lineStart: 6,
    });
  });
});

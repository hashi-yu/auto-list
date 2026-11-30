import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeShiftEnterAction,
  computeSpaceInputIndent,
  getLineAroundOffset,
  matchOrderedListLine,
} from "./list-continuation.ts";

describe("matchOrderedListLine", () => {
  it("matches a standard numbered list item", () => {
    const match = matchOrderedListLine("1. aaaa");
    assert.deepEqual(match, {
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
      indent: "  ",
      number: 10,
      delimiter: ")",
      space: " ",
      content: "hello world",
      prefix: "  10) ",
    });
  });

  it("ignores lines without whitespace after the delimiter", () => {
    assert.equal(matchOrderedListLine("1.aaaa"), null);
    assert.equal(matchOrderedListLine("v1.0 release"), null);
    assert.equal(matchOrderedListLine("plain text"), null);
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

  it("continues and indents when splitting a non-empty item mid-line", () => {
    assert.deepEqual(computeShiftEnterAction("1. aaa", "bbb"), {
      kind: "continue",
      currentLineIndentToAdd: "  ",
      nextPrefix: "  2. ",
    });
  });

  it("exits an empty numbered item (including indent) by default", () => {
    assert.deepEqual(computeShiftEnterAction("  2. ", ""), {
      kind: "exit",
      deleteLength: 5,
    });
  });

  it("does not exit an empty item when exitOnEmptyItem is false", () => {
    assert.deepEqual(
      computeShiftEnterAction("  2. ", "", { exitOnEmptyItem: false }),
      { kind: "none" },
    );
  });

  it("does nothing when caret is right after prefix with content after it", () => {
    assert.deepEqual(computeShiftEnterAction("1. ", "aaaa"), {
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
  it("indents as soon as '1. ' is typed at the start of a line", () => {
    assert.equal(computeSpaceInputIndent("1. "), "  ");
    assert.equal(computeSpaceInputIndent("12) "), "  ");
  });

  it("does not indent lines that are already indented or have trailing content", () => {
    assert.equal(computeSpaceInputIndent("  1. "), null);
    assert.equal(computeSpaceInputIndent("1. aaaa "), null);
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

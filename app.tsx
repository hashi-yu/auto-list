import { useEffect } from "react";
import { definePluginApp, useSettings } from "@get-bb/plugin-sdk/app";
import {
  computeShiftEnterAction,
  computeSpaceInputIndent,
  getLineAroundOffset,
} from "./list-continuation";

interface AutoListSettings {
  enabled: boolean;
  exitOnEmptyItem: boolean;
}

const runtimeSettings: AutoListSettings = {
  enabled: true,
  exitOnEmptyItem: true,
};

function SettingsSync() {
  const { values } = useSettings();

  useEffect(() => {
    runtimeSettings.enabled = values?.enabled !== false;
    runtimeSettings.exitOnEmptyItem = values?.exitOnEmptyItem !== false;
  }, [values?.enabled, values?.exitOnEmptyItem]);

  return null;
}

function isShiftEnterKeydown(event: KeyboardEvent): boolean {
  if (event.defaultPrevented) return false;
  if (event.isComposing || event.keyCode === 229) return false;
  return (
    event.key === "Enter" &&
    event.shiftKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey
  );
}

function findEditableRoot(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Node)) return null;
  const element = target instanceof HTMLElement ? target : target.parentElement;
  if (!element) return null;
  if (element instanceof HTMLTextAreaElement) return element;
  return element.closest<HTMLElement>('[contenteditable="true"], [contenteditable=""]');
}

function setNativeTextareaValue(textarea: HTMLTextAreaElement, value: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    "value",
  );
  if (descriptor?.set) {
    descriptor.set.call(textarea, value);
  } else {
    textarea.value = value;
  }
}

function replaceTextareaRange(
  textarea: HTMLTextAreaElement,
  start: number,
  end: number,
  replacement: string,
): void {
  textarea.focus();
  textarea.setSelectionRange(start, end);

  const beforeValue = textarea.value;
  const inserted =
    typeof document.execCommand === "function" &&
    document.execCommand(
      replacement === "" ? "delete" : "insertText",
      false,
      replacement === "" ? undefined : replacement,
    );

  if (inserted && textarea.value !== beforeValue) {
    return;
  }

  const nextValue = beforeValue.slice(0, start) + replacement + beforeValue.slice(end);
  const nextCaret = start + replacement.length;
  setNativeTextareaValue(textarea, nextValue);
  textarea.setSelectionRange(nextCaret, nextCaret);
  textarea.dispatchEvent(
    new InputEvent("input", {
      bubbles: true,
      cancelable: false,
      inputType: replacement === "" ? "deleteContentBackward" : "insertText",
      data: replacement === "" ? null : replacement,
    }),
  );
}

function handleTextareaShiftEnter(
  textarea: HTMLTextAreaElement,
  event: KeyboardEvent,
): void {
  if (textarea.readOnly || textarea.disabled) return;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  if (start === null || end === null || start !== end) return;

  const { lineBeforeCaret, lineAfterCaret, lineStart } = getLineAroundOffset(
    textarea.value,
    start,
  );
  const action = computeShiftEnterAction(lineBeforeCaret, lineAfterCaret, {
    exitOnEmptyItem: runtimeSettings.exitOnEmptyItem,
  });

  if (action.kind === "none") return;

  event.preventDefault();
  event.stopImmediatePropagation();

  if (action.kind === "continue") {
    if (action.currentLineIndentToAdd.length > 0) {
      replaceTextareaRange(
        textarea,
        lineStart,
        end,
        `${action.currentLineIndentToAdd}${lineBeforeCaret}\n${action.nextPrefix}`,
      );
    } else {
      replaceTextareaRange(textarea, start, end, `\n${action.nextPrefix}`);
    }
  } else {
    replaceTextareaRange(textarea, lineStart, start, "");
  }
}

function serializeFragmentText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? "";
  }
  if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) {
    return "";
  }
  if (node instanceof HTMLBRElement) {
    return "\n";
  }
  let result = "";
  for (const child of node.childNodes) {
    result += serializeFragmentText(child);
  }
  return result;
}

function findBlockContainer(startNode: Node, editable: HTMLElement): HTMLElement {
  let current: Node | null = startNode;
  while (current && current !== editable) {
    if (current instanceof HTMLElement) {
      const display = window.getComputedStyle(current).display;
      if (
        display === "block" ||
        display === "list-item" ||
        display === "flex" ||
        display === "grid" ||
        current.tagName === "P" ||
        current.tagName === "DIV" ||
        current.tagName === "LI"
      ) {
        return current;
      }
    }
    current = current.parentNode;
  }
  return editable;
}

interface ContentEditableLineInfo {
  lineBeforeCaret: string;
  lineAfterCaret: string;
  block: HTMLElement;
  lineStartOffsetInBlock: number;
  caretOffsetInBlock: number;
}

function getContentEditableLineAroundCaret(
  editable: HTMLElement,
): ContentEditableLineInfo | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || !selection.isCollapsed) {
    return null;
  }
  const range = selection.getRangeAt(0);
  if (!editable.contains(range.startContainer)) return null;

  const block = findBlockContainer(range.startContainer, editable);

  const beforeRange = document.createRange();
  beforeRange.setStart(block, 0);
  beforeRange.setEnd(range.startContainer, range.startOffset);
  const beforeText = serializeFragmentText(beforeRange.cloneContents());
  const lastNewline = beforeText.lastIndexOf("\n");
  const lineStartOffsetInBlock = lastNewline === -1 ? 0 : lastNewline + 1;
  const lineBeforeCaret = beforeText.slice(lineStartOffsetInBlock);

  const afterRange = document.createRange();
  afterRange.setStart(range.startContainer, range.startOffset);
  afterRange.setEnd(block, block.childNodes.length);
  const afterText = serializeFragmentText(afterRange.cloneContents());
  const nextNewline = afterText.indexOf("\n");
  const lineAfterCaret =
    nextNewline === -1 ? afterText : afterText.slice(0, nextNewline);

  return {
    lineBeforeCaret,
    lineAfterCaret,
    block,
    lineStartOffsetInBlock,
    caretOffsetInBlock: beforeText.length,
  };
}

/**
 * Resolves a character offset (where `<br>` counts as 1 char `\n`) inside `block`
 * to a DOM `{ node, offset }` point suitable for `Range.setStart`.
 */
function resolveOffsetInBlock(
  block: HTMLElement,
  targetOffset: number,
): { node: Node; offset: number } | null {
  let remaining = targetOffset;

  function walk(node: Node): { node: Node; offset: number } | null {
    if (node.nodeType === Node.TEXT_NODE) {
      const length = (node as Text).data.length;
      if (remaining <= length) {
        return { node, offset: remaining };
      }
      remaining -= length;
      return null;
    }
    if (node instanceof HTMLBRElement) {
      if (remaining === 0 && node.parentNode) {
        const index = Array.prototype.indexOf.call(node.parentNode.childNodes, node);
        return { node: node.parentNode, offset: index };
      }
      remaining -= 1;
      if (remaining === 0 && node.parentNode) {
        const index = Array.prototype.indexOf.call(node.parentNode.childNodes, node);
        return { node: node.parentNode, offset: index + 1 };
      }
      return null;
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      for (const child of node.childNodes) {
        const found = walk(child);
        if (found) return found;
      }
    }
    return null;
  }

  return walk(block) ?? { node: block, offset: block.childNodes.length };
}

function setCollapsedSelection(node: Node, offset: number): boolean {
  const selection = window.getSelection();
  if (!selection) return false;
  const range = document.createRange();
  range.setStart(node, offset);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  return true;
}

function insertTextIntoContentEditable(editable: HTMLElement, text: string): void {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return;
  if (!editable.contains(selection.anchorNode)) return;

  if (typeof document.execCommand === "function") {
    const ok = document.execCommand("insertText", false, text);
    if (ok) return;
  }

  const range = selection.getRangeAt(0);
  range.deleteContents();
  const textNode = document.createTextNode(text);
  range.insertNode(textNode);
  range.setStartAfter(textNode);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  editable.dispatchEvent(
    new InputEvent("input", {
      bubbles: true,
      cancelable: false,
      inputType: "insertText",
      data: text,
    }),
  );
}

function indentCurrentLineInContentEditable(
  editable: HTMLElement,
  lineInfo: ContentEditableLineInfo,
  indent: string,
): void {
  const lineStartPoint = resolveOffsetInBlock(
    lineInfo.block,
    lineInfo.lineStartOffsetInBlock,
  );
  if (!lineStartPoint) return;

  setCollapsedSelection(lineStartPoint.node, lineStartPoint.offset);
  insertTextIntoContentEditable(editable, indent);

  // Restore caret to its original position (shifted right by the inserted indent)
  // so the host editor's Shift+Enter newline happens at the user's caret.
  const restoredPoint = resolveOffsetInBlock(
    lineInfo.block,
    lineInfo.caretOffsetInBlock + indent.length,
  );
  if (restoredPoint) {
    setCollapsedSelection(restoredPoint.node, restoredPoint.offset);
  }
}

function deletePrefixInContentEditable(
  editable: HTMLElement,
  deleteLength: number,
): void {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || !selection.isCollapsed) return;
  const range = selection.getRangeAt(0);
  if (!editable.contains(range.startContainer)) return;

  // Walk backwards across text nodes inside the current block to select `deleteLength` characters.
  const block = findBlockContainer(range.startContainer, editable);
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let node = walker.nextNode();
  while (node) {
    textNodes.push(node as Text);
    node = walker.nextNode();
  }

  let endNode: Text | null = null;
  let endOffset = 0;

  if (range.startContainer.nodeType === Node.TEXT_NODE) {
    endNode = range.startContainer as Text;
    endOffset = range.startOffset;
  } else {
    // Caret is in an element node; find the last text node before the caret offset.
    for (let i = textNodes.length - 1; i >= 0; i--) {
      const candidate = textNodes[i]!;
      const pos = range.startContainer.compareDocumentPosition(candidate);
      if (pos & Node.DOCUMENT_POSITION_PRECEDING) {
        endNode = candidate;
        endOffset = candidate.data.length;
        break;
      }
    }
  }

  if (!endNode) return;
  const endIndex = textNodes.indexOf(endNode);
  if (endIndex === -1) return;

  let remaining = deleteLength;
  let startNode: Text = endNode;
  let startOffset = endOffset;

  for (let i = endIndex; i >= 0 && remaining > 0; i--) {
    const current = textNodes[i]!;
    const available = i === endIndex ? endOffset : current.data.length;
    const take = Math.min(available, remaining);
    startNode = current;
    startOffset = available - take;
    remaining -= take;
  }

  if (remaining > 0) return;

  const deleteRange = document.createRange();
  deleteRange.setStart(startNode, startOffset);
  deleteRange.setEnd(endNode, endOffset);
  selection.removeAllRanges();
  selection.addRange(deleteRange);

  if (typeof document.execCommand === "function") {
    const ok = document.execCommand("delete", false);
    if (ok) return;
  }

  deleteRange.deleteContents();
  deleteRange.collapse(true);
  selection.removeAllRanges();
  selection.addRange(deleteRange);
  editable.dispatchEvent(
    new InputEvent("input", {
      bubbles: true,
      cancelable: false,
      inputType: "deleteContentBackward",
      data: null,
    }),
  );
}

function handleContentEditableShiftEnter(
  editable: HTMLElement,
  event: KeyboardEvent,
  signal: AbortSignal,
): void {
  const lineInfo = getContentEditableLineAroundCaret(editable);
  if (!lineInfo) return;

  const action = computeShiftEnterAction(
    lineInfo.lineBeforeCaret,
    lineInfo.lineAfterCaret,
    { exitOnEmptyItem: runtimeSettings.exitOnEmptyItem },
  );

  if (action.kind === "none") return;

  if (action.kind === "exit") {
    event.preventDefault();
    event.stopImmediatePropagation();
    deletePrefixInContentEditable(editable, action.deleteLength);
    return;
  }

  // If the first item had no leading indent, indent it before the newline lands.
  if (action.currentLineIndentToAdd.length > 0) {
    indentCurrentLineInContentEditable(
      editable,
      lineInfo,
      action.currentLineIndentToAdd,
    );
  }

  // Let the host editor handle Shift+Enter's newline natively (works with
  // ProseMirror, TipTap, Lexical, CodeMirror, and plain contenteditable),
  // then insert the next list prefix right after the newline lands.
  let inserted = false;
  let fallbackTimer: number | null = null;

  const cleanup = () => {
    editable.removeEventListener("input", onInput);
    if (fallbackTimer !== null) {
      window.clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
  };

  const applyPrefix = () => {
    if (inserted || signal.aborted) return;
    inserted = true;
    cleanup();
    insertTextIntoContentEditable(editable, action.nextPrefix);
  };

  const onInput = () => {
    queueMicrotask(applyPrefix);
  };

  editable.addEventListener("input", onInput, { once: true, signal });
  fallbackTimer = window.setTimeout(applyPrefix, 0);
}

let isApplyingPluginEdit = false;

function withPluginEditGuard(fn: () => void): void {
  isApplyingPluginEdit = true;
  try {
    fn();
  } finally {
    isApplyingPluginEdit = false;
  }
}

function isSpaceInsertInputEvent(event: Event): boolean {
  if (!(event instanceof InputEvent)) return false;
  if (event.isComposing) return false;
  if (event.inputType !== "insertText") return false;
  return event.data === " ";
}

function handleTextareaSpaceInput(textarea: HTMLTextAreaElement): void {
  if (textarea.readOnly || textarea.disabled) return;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  if (start === null || end === null || start !== end) return;

  const { lineBeforeCaret, lineStart } = getLineAroundOffset(
    textarea.value,
    start,
  );
  const indent = computeSpaceInputIndent(lineBeforeCaret);
  if (!indent) return;

  withPluginEditGuard(() => {
    replaceTextareaRange(textarea, lineStart, lineStart, indent);
    const nextCaret = start + indent.length;
    textarea.setSelectionRange(nextCaret, nextCaret);
  });
}

function handleContentEditableSpaceInput(editable: HTMLElement): void {
  const lineInfo = getContentEditableLineAroundCaret(editable);
  if (!lineInfo) return;

  const indent = computeSpaceInputIndent(lineInfo.lineBeforeCaret);
  if (!indent) return;

  withPluginEditGuard(() => {
    indentCurrentLineInContentEditable(editable, lineInfo, indent);
  });
}

export default definePluginApp((app) => {
  app.slots.experimental_appOverlay({
    id: "settings-sync",
    component: SettingsSync,
  });

  app.contentScripts.register({
    id: "ordered-list-continuation",
    mount({ signal }) {
      const onKeyDown = (event: KeyboardEvent) => {
        if (!runtimeSettings.enabled) return;
        if (!isShiftEnterKeydown(event)) return;

        const editable = findEditableRoot(event.target);
        if (!editable) return;

        if (editable instanceof HTMLTextAreaElement) {
          handleTextareaShiftEnter(editable, event);
        } else {
          handleContentEditableShiftEnter(editable, event, signal);
        }
      };

      const onInput = (event: Event) => {
        if (isApplyingPluginEdit) return;
        if (!runtimeSettings.enabled) return;
        if (!isSpaceInsertInputEvent(event)) return;

        const editable = findEditableRoot(event.target);
        if (!editable) return;

        if (editable instanceof HTMLTextAreaElement) {
          handleTextareaSpaceInput(editable);
        } else {
          handleContentEditableSpaceInput(editable);
        }
      };

      document.addEventListener("keydown", onKeyDown, {
        capture: true,
        signal,
      });
      document.addEventListener("input", onInput, {
        capture: true,
        signal,
      });

      return () => {
        document.removeEventListener("keydown", onKeyDown, { capture: true });
        document.removeEventListener("input", onInput, { capture: true });
      };
    },
  });
});

Write numbered lists in the BB composer without typing every number by hand. Typing `1. ` at the start of a line indents the item with two spaces, and pressing `Shift+Enter` starts the next line with `  2. ` while leaving regular `Enter` to send messages as usual.

## What you get

- Instant indentation when you type `1. ` or `1) ` at the start of a line, turning it into `  1. ` or `  1) `.
- Automatic sequential numbering on `Shift+Enter` (for example, `  1. first` continues with `  2. `, preserving indentation and multi-digit numbers).
- Clean list exit when pressing `Shift+Enter` on an empty numbered item such as `  2. `, clearing the marker and its leading spaces.
- Safe handling of IME composition, deletions, undo, and ordinary `Enter` submission.

## Settings

Configure behavior from Settings under Auto List or via `bb plugin config auto-list`:

- **Enable numbered list continuation** (`enabled`, default `true`): toggle auto-indentation and `Shift+Enter` numbering on or off.
- **Clear empty numbered item on Shift+Enter** (`exitOnEmptyItem`, default `true`): clear an empty numbered marker when pressing `Shift+Enter` to exit the list.

## How it works

Auto List registers a frontend content script for `keydown` and `input` events in editable composer fields, plus a lightweight overlay that syncs plugin settings without requiring a reload. It runs entirely locally inside BB with no external services, accounts, or API keys.

## Requirements

Requires BB 0.50 or later with Plugin SDK 0.6.157 or later.

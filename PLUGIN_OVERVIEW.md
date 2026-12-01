Write numbered and bulleted lists in the BB composer without typing every marker by hand. Typing `1. `, `- `, or `* ` at the start of a line indents the item with two spaces, and pressing `Shift+Enter` starts the next line with `  2. `, `  - `, or `  * ` while leaving regular `Enter` to send messages as usual.

## What you get

- Instant indentation when you type `1. `, `1) `, `- `, or `* ` at the start of a line, turning it into `  1. `, `  1) `, `  - `, or `  * `.
- Automatic continuation on `Shift+Enter` for both numbered lists (`  1. first` continues with `  2. `) and bulleted lists (`  - first` continues with `  - `), preserving indentation and multi-digit numbers.
- Clean list exit when pressing `Shift+Enter` on an empty item such as `  2. ` or `  - `, clearing the marker and its leading spaces.
- Safe handling of IME composition, deletions, undo, and ordinary `Enter` submission.

## Settings

Configure behavior from Settings under Auto List or via `bb plugin config auto-list`:

- **Enable list auto-indentation and continuation** (`enabled`, default `true`): toggle auto-indentation and `Shift+Enter` list continuation on or off.
- **Clear empty list item on Shift+Enter** (`exitOnEmptyItem`, default `true`): clear an empty list marker when pressing `Shift+Enter` to exit the list.

## How it works

Auto List registers a frontend content script for `keydown` and `input` events in editable composer fields, plus a lightweight overlay that syncs plugin settings without requiring a reload. It runs entirely locally inside BB with no external services, accounts, or API keys.

## Requirements

Requires BB 0.50 or later with Plugin SDK 0.6.157 or later.

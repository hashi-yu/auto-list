# bb-plugin-auto-list

BB plugin that automatically indents and continues numbered and bulleted lists in the composer.

![Auto List demo](./assets/demo.gif)

## Install

```sh
bb plugin install https://github.com/hashi-yu/auto-list
```

Or pin to a semver release tag:

```sh
bb plugin install git:https://github.com/hashi-yu/auto-list.git@^0.2.0
```

## Behavior

- Typing `1. `, `1) `, `- `, or `* ` at the start of a line immediately indents it with 2 spaces (e.g. `  1. `, `  - `).
- Pressing `Shift+Enter` on a list item continues the list on the next line (e.g. `  1. aaaa` → `  2. `, `  - aaaa` → `  - `).
- If an unindented item (e.g. pasted `1. aaaa` or `- aaaa`) is continued with `Shift+Enter`, it indents both the current line and the new line with 2 spaces.
- Pressing `Shift+Enter` on an empty list item (e.g. `  2. ` or `  - `) clears the marker (and its indent) to exit the list (configurable in Settings).
- Ignores IME composition (`isComposing`), deletion/undo, and regular `Enter` (does not interfere with sending messages).

## Settings

- **Enable list auto-indentation and continuation** (`enabled`, default: `true`)
- **Clear empty list item on Shift+Enter** (`exitOnEmptyItem`, default: `true`)

## Development

```sh
npm run typecheck
npm test
npm run build
```

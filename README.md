# bb-plugin-auto-list

BB plugin that automatically indents and continues numbered lists in the composer.

![Auto List demo](./assets/demo.gif)

## Install

```sh
bb plugin install https://github.com/hashi-yu/auto-list
```

Or pin to a semver release tag:

```sh
bb plugin install git:https://github.com/hashi-yu/auto-list.git@^0.1.0
```

## Behavior

- Typing `1. ` at the start of a line immediately indents it to `  1. `.
- Pressing `Shift+Enter` on a numbered item (e.g. `  1. aaaa`) inserts a new line starting with `  2. `.
- If an unindented item (e.g. pasted `1. aaaa`) is continued with `Shift+Enter`, it indents both the current line and the new line with 2 spaces.
- Pressing `Shift+Enter` on an empty numbered item (e.g. `  2. `) clears the marker (and its indent) to exit the list (configurable in Settings).
- Ignores IME composition (`isComposing`), deletion/undo, and regular `Enter` (does not interfere with sending messages).

## Settings

- **Enable numbered list continuation** (`enabled`, default: `true`)
- **Clear empty numbered item on Shift+Enter** (`exitOnEmptyItem`, default: `true`)

## Development

```sh
npm run typecheck
npm test
npm run build
```

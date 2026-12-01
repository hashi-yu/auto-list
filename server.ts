import type { BbPluginApi } from "@get-bb/plugin-sdk";

export default async function plugin(bb: BbPluginApi) {
  bb.settings.define({
    enabled: {
      type: "boolean",
      label: "Enable list auto-indentation and continuation",
      default: true,
    },
    exitOnEmptyItem: {
      type: "boolean",
      label: "Clear empty list item on Shift+Enter",
      default: true,
    },
  });

  bb.log.info("loaded");
}

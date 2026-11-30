import type { BbPluginApi } from "@get-bb/plugin-sdk";

export default async function plugin(bb: BbPluginApi) {
  bb.settings.define({
    enabled: {
      type: "boolean",
      label: "Enable numbered list continuation",
      default: true,
    },
    exitOnEmptyItem: {
      type: "boolean",
      label: "Clear empty numbered item on Shift+Enter",
      default: true,
    },
  });

  bb.log.info("loaded");
}

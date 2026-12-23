import { defineRpc, PluginAttachmentSearchPayloadSchema } from "@getpaseo/plugin";
import { z } from "zod";

/** The attachment source whose chips carry passages quoted from agent replies. */
export const CHAT_SELECTION_SOURCE = "chat-selection";

/**
 * The search of the source's picker in the composer's attachment menu. Paseo requires one for every
 * attachment source. Chips come from selecting text in a reply, so it finds nothing.
 */
export const chatSelectionSearch = defineRpc({
  name: "chat-selection.search",
  input: z.object({ query: z.string() }),
  output: PluginAttachmentSearchPayloadSchema,
});

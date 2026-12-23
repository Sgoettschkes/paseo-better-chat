import type { PluginServerContext } from "@getpaseo/plugin/server";
import { chatSelectionSearch } from "./shared/chat-selection";

export default function contribute(server: PluginServerContext) {
  server.handle(chatSelectionSearch, async () => ({ items: [] }));
  return () => {};
}

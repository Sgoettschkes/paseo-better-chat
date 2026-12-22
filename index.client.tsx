import type { PluginClientContext } from "@getpaseo/plugin/client";
import { CHAT_CSS } from "./client/styles";
import { injectStyles } from "./client/web";

export default function contribute(_client: PluginClientContext) {
  return injectStyles(CHAT_CSS);
}

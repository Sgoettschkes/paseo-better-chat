import type { PluginClientContext } from "@getpaseo/plugin/client";
import { chatAboutSelections } from "./client/chat-about";
import { focusInputOnReturn } from "./client/input-focus";
import { CHAT_CSS } from "./client/styles";
import { injectStyles } from "./client/web";

export default function contribute(client: PluginClientContext) {
  const removeStyles = injectStyles(CHAT_CSS);
  const stopFocus = focusInputOnReturn(client);
  const stopChatAbout = chatAboutSelections(client);
  return () => {
    stopChatAbout();
    stopFocus();
    removeStyles();
  };
}

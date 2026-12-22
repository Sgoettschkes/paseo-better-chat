import {
  type PluginChatFooterItemProps,
  type PluginClientContext,
  useAgent,
  useWorkspaceLayout,
} from "@getpaseo/plugin/client";
import { useEffect } from "react";
import { watchInputFocus } from "./web";

/**
 * Puts the cursor in the focused agent's composer, or else in the terminal on screen, when the app
 * window gets focus back, when a chat or terminal comes on screen, and when the user switches tabs,
 * unless a text field already has the cursor. Returns the stop.
 */
export function focusInputOnReturn(client: PluginClientContext): () => void {
  const hasComposers = typeof client.composers === "function";

  const { request, stop } = watchInputFocus(() => {
    if (!hasComposers) return false;
    // Empty unless the focused tab of the workspace on screen is an agent.
    const [composer] = client.composers({ focused: true });
    if (!composer) return false;
    composer.focus().catch(() => {});
    return true;
  });

  // Apps without chat footer items still get the window and terminal triggers.
  if (!hasComposers || !client.addChatFooterItem) return stop;

  // Draws nothing. Each chat mounts one, so it notices the chat coming on screen and the focused
  // tab of its workspace changing.
  function InputFocus({ agentId }: PluginChatFooterItemProps) {
    const workspaceId = useAgent(agentId, (agent) => agent.workspaceId) ?? "";
    const focusedTabId = useWorkspaceLayout(workspaceId, (state) => state.focusedTabId);
    useEffect(request, [focusedTabId]);
    return null;
  }

  const removeFooter = client.addChatFooterItem({ id: "input-focus", Component: InputFocus });
  return () => {
    removeFooter();
    stop();
  };
}

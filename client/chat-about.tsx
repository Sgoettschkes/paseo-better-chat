import { defineAttachmentSource } from "@getpaseo/plugin";
import type {
  PluginChatFooterItemProps,
  PluginClientContext,
  PluginComposer,
  PluginComposerAttachment,
} from "@getpaseo/plugin/client";
import { View } from "react-native";
import { CHAT_SELECTION_SOURCE, chatSelectionSearch } from "../shared/chat-selection";
import {
  type ChatSelection,
  excerpt,
  formatChatSelection,
  parseChatSelection,
} from "./chat-selection-format";
import { agentMarkerTestId, type ChipPress, watchChatSelections } from "./web/chat-about";

// Paseo requires a source for plugin chips and lists it in the composer's attachment menu. Its
// picker finds nothing, so the placeholder says where chips come from.
const source = defineAttachmentSource({
  id: CHAT_SELECTION_SOURCE,
  title: "Chat selection",
  icon: "MessageSquareQuote",
  pickerTitle: "Chat about a passage",
  searchPlaceholder: "Select text in an agent reply and choose Chat about this",
  search: chatSelectionSearch,
});

// A chip's press opens its URL. `about:` is a scheme Paseo refuses to open, so the press does
// nothing (found by the Annotate plugin by iicdii).
const CHIP_URL = "about:blank";

// Draws nothing. Each chat mounts one, so the selection code can tell which agent's chat a
// passage is in.
function AgentMarker({ agentId }: PluginChatFooterItemProps) {
  return <View testID={agentMarkerTestId(agentId)} />;
}

const LABEL = "Quote";

let nextId = 0;

function newItemId(): string {
  nextId += 1;
  return `chat-selection-${Date.now()}-${nextId}`;
}

function ownChips(composer: PluginComposer): PluginComposerAttachment[] {
  return composer.attachments.filter((attachment) => attachment.sourceId === CHAT_SELECTION_SOURCE);
}

// "Quote 1", "Quote 2", …: one past the highest number on the composer's chips, so each chip's
// label tells it apart from the others when it is pressed.
function nextIdentifier(composer: PluginComposer): string {
  let highest = 0;
  for (const chip of ownChips(composer)) {
    const number = Number(chip.item.identifier.slice(LABEL.length + 1));
    if (chip.item.identifier.startsWith(`${LABEL} `) && number > highest) highest = number;
  }
  return `${LABEL} ${highest + 1}`;
}

function chipItem(selection: ChatSelection, identifier: string) {
  return {
    id: newItemId(),
    identifier,
    title: excerpt(selection.quote, 60),
    subtitle: selection.comment.trim() ? excerpt(selection.comment, 80) : undefined,
    url: CHIP_URL,
    text: formatChatSelection(selection),
    resourceType: CHAT_SELECTION_SOURCE,
  };
}

// The chip whose identifier stands as words of their own in one of the pressed chip's labels, so
// "Quote 1" does not match a label naming "Quote 12".
function pressedChip(composer: PluginComposer, labels: readonly string[]) {
  const padded = labels.map((label) => ` ${label.replace(/\s+/g, " ")} `);
  return ownChips(composer).find(({ item }) =>
    padded.some((label) => label.includes(` ${item.identifier} `)),
  );
}

// Puts `chip` in place of `old`, keeping the order: Paseo can only add a chip at the end, so the
// chips after it go and come back too, with new IDs so a removal that lands late cannot take them.
function replaceChip(
  composer: PluginComposer,
  old: PluginComposerAttachment,
  chip: ReturnType<typeof chipItem>,
): void {
  const chips = ownChips(composer);
  const following = chips.slice(chips.findIndex(({ item }) => item.id === old.item.id) + 1);
  for (const { item } of [old, ...following]) {
    composer.removeAttachment({ sourceId: CHAT_SELECTION_SOURCE, itemId: item.id });
  }
  composer.addAttachment({ sourceId: CHAT_SELECTION_SOURCE, item: chip });
  for (const { item } of following) {
    composer.addAttachment({ sourceId: CHAT_SELECTION_SOURCE, item: { ...item, id: newItemId() } });
  }
}

/**
 * Adds "Chat about this" to text selected in agent replies. Saving its card attaches the passage
 * and the comment to that agent's message box as a chip, which goes out with the next message.
 * Pressing the chip opens the card again to change the comment. Returns the stop. Does nothing in
 * apps without composers or attachment sources.
 */
export function chatAboutSelections(client: PluginClientContext): () => void {
  if (typeof client.composers !== "function" || typeof client.addAttachmentSource !== "function") {
    return () => {};
  }

  const removeSource = client.addAttachmentSource(source);
  const removeMarker = client.addChatFooterItem?.({ id: "agent-marker", Component: AgentMarker });
  const composerOf = (agentId: string | null) =>
    client.composers(agentId ? { agentId } : { focused: true })[0];

  const onSave = (selection: ChatSelection, agentId: string | null) => {
    const composer = composerOf(agentId);
    if (!composer) return;
    composer.addAttachment({
      sourceId: CHAT_SELECTION_SOURCE,
      item: chipItem(selection, nextIdentifier(composer)),
    });
    composer.focus().catch(() => {});
  };

  const onChip = ({ labels, agentId, openCard }: ChipPress): boolean => {
    const composer = composerOf(agentId);
    const chip = composer && pressedChip(composer, labels);
    const selection = chip && parseChatSelection(chip.item.text);
    if (!composer || !chip || !selection) return false;
    openCard({
      comment: selection.comment,
      onSave: (comment) => {
        replaceChip(composer, chip, chipItem({ ...selection, comment }, chip.item.identifier));
        composer.focus().catch(() => {});
      },
    });
    return true;
  };

  const stopWatching = watchChatSelections(onSave, onChip);

  return () => {
    stopWatching();
    removeMarker?.();
    removeSource();
  };
}

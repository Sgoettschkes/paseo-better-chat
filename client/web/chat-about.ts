import { Platform } from "react-native";
import type { ChatSelection } from "../chat-selection-format";

// This plugin typechecks without the DOM library. Declare only what this module uses.
interface DomRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
}
interface DomNode {
  nodeType: number;
  parentElement: DomElement | null;
}
interface DomStyle {
  [property: string]: string;
}
interface DomElement extends DomNode {
  style: DomStyle;
  textContent: string | null;
  innerHTML: string;
  isConnected: boolean;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  matches(selectors: string): boolean;
  closest(selectors: string): DomElement | null;
  contains(node: DomNode | null): boolean;
  querySelectorAll(selectors: string): ArrayLike<DomElement>;
  getClientRects(): ArrayLike<DomRect>;
  getBoundingClientRect(): DomRect;
  appendChild(node: DomElement): void;
  addEventListener(type: string, listener: (event: DomEvent) => void): void;
  dispatchEvent(event: unknown): boolean;
  focus(): void;
  remove(): void;
}
interface DomTextArea extends DomElement {
  value: string;
  placeholder: string;
  rows: number;
  setSelectionRange(start: number, end: number): void;
}
interface DomEvent {
  target: DomNode | null;
  key?: string;
  shiftKey?: boolean;
  isComposing?: boolean;
  defaultPrevented: boolean;
  preventDefault(): void;
  stopPropagation(): void;
}
interface DomRange {
  commonAncestorContainer: DomNode;
  startContainer: DomNode;
  endContainer: DomNode;
  cloneRange(): DomRange;
  getBoundingClientRect(): DomRect;
  getClientRects(): ArrayLike<DomRect>;
}
interface DomSelection {
  isCollapsed: boolean;
  rangeCount: number;
  getRangeAt(index: number): DomRange;
  removeAllRanges(): void;
  toString(): string;
}
interface DataTransferLike {
  getData(format: string): string;
}
interface Web {
  document: {
    body: DomElement;
    createElement(tag: string): DomElement;
    addEventListener(type: string, listener: (event: DomEvent) => void, capture?: boolean): void;
    removeEventListener(type: string, listener: (event: DomEvent) => void, capture?: boolean): void;
  };
  innerWidth: number;
  innerHeight: number;
  getSelection(): DomSelection | null;
  setTimeout(callback: () => void, ms: number): number;
  ClipboardEvent?: new (
    type: string,
    init: { bubbles: boolean; cancelable: boolean; clipboardData: DataTransferLike },
  ) => { defaultPrevented: boolean };
  DataTransfer?: new () => DataTransferLike;
  Highlight?: new (range: DomRange) => unknown;
  CSS?: { highlights?: { set(name: string, highlight: unknown): void; delete(name: string): void } };
}

const ELEMENT_NODE = 1;
const ASSISTANT_MESSAGE = '[data-testid="assistant-message"]';
const PANE = '[data-testid^="workspace-pane-"]';
const CODE_BLOCK = '[data-paseo-markdown-tag="pre"]';
const CODE_SPAN = '[data-paseo-markdown-tag="code"]';
const CODE_LANGUAGE_ATTRIBUTE = "data-paseo-markdown-language";
/** Marks the passage while its card is open, since the card's text field takes the selection. */
export const SELECTION_HIGHLIGHT = "better-chat-selection";
const GAP = 8;
const CARD_WIDTH = 460;
// Roughly the card's height, to tell whether it fits under the passage.
const CARD_HEIGHT = 150;
/** A plugin chip in a message box. */
const CHIP = '[data-testid="composer-plugin-resource-attachment-pill"]';

const FONT = "inherit";
const SURFACE = "var(--colors-surface1, #1f1f1f)";
const FIELD = "var(--colors-surface0, #111)";
const BORDER = "var(--colors-border, #333)";
const FOREGROUND = "var(--colors-foreground, #eee)";
const ACCENT = "var(--colors-accent, #3b82f6)";
const ACCENT_FOREGROUND = "var(--colors-accent-foreground, #fff)";

/** Where a chat says which agent it belongs to; see `agentMarkerTestId`. */
export const AGENT_MARKER_PREFIX = "better-chat-agent-";

/** The test ID of an element in an agent's chat that names the agent. */
export function agentMarkerTestId(agentId: string): string {
  return `${AGENT_MARKER_PREFIX}${agentId}`;
}

function elementOf(node: DomNode | null): DomElement | null {
  if (!node) return null;
  return node.nodeType === ELEMENT_NODE ? (node as DomElement) : node.parentElement;
}

function isVisible(element: DomElement): boolean {
  return element.getClientRects().length > 0;
}

// The agent whose chat holds `from`: the one agent marker found walking up from it, within its pane.
// Two markers at the same level mean two chats, so no answer beats a wrong one.
function agentIdAround(from: DomElement): string | null {
  const selector = `[data-testid^="${AGENT_MARKER_PREFIX}"]`;
  for (let node: DomElement | null = from; node; node = node.parentElement) {
    const markers = Array.from(node.querySelectorAll(selector)).filter(isVisible);
    if (markers.length === 1) {
      return markers[0].getAttribute("data-testid")?.slice(AGENT_MARKER_PREFIX.length) || null;
    }
    if (markers.length > 1 || node.matches(PANE)) return null;
  }
  return null;
}

// The selection as Markdown, from Paseo's own copy handler: agent replies turn a copied selection
// back into Markdown. A copy event with its own DataTransfer runs that handler without touching the
// clipboard.
function hostMarkdown(web: Web, target: DomElement): string | null {
  const { ClipboardEvent, DataTransfer } = web;
  if (!ClipboardEvent || !DataTransfer) return null;
  try {
    const clipboardData = new DataTransfer();
    const event = new ClipboardEvent("copy", { bubbles: true, cancelable: true, clipboardData });
    target.dispatchEvent(event);
    if (!event.defaultPrevented) return null;
    const text = clipboardData.getData("text/plain");
    return text.trim() ? text : null;
  } catch {
    return null;
  }
}

interface Selected {
  range: DomRange;
  start: DomElement;
  agentId: string | null;
}

// The selection when it lies in agent replies of one chat, else null.
function readSelection(web: Web): Selected | null {
  const selection = web.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  if (!selection.toString().trim()) return null;
  const range = selection.getRangeAt(0);
  const start = elementOf(range.startContainer);
  const end = elementOf(range.endContainer);
  if (!start?.closest(ASSISTANT_MESSAGE) || !end?.closest(ASSISTANT_MESSAGE)) return null;
  if (start.closest(PANE) !== end.closest(PANE)) return null;
  return { range: range.cloneRange(), start, agentId: agentIdAround(start) };
}

function quoteOf(web: Web, selected: Selected): Pick<ChatSelection, "quote" | "code"> {
  const selection = web.getSelection();
  const common = elementOf(selected.range.commonAncestorContainer);
  const block = common?.closest(CODE_BLOCK) ?? null;
  const inCode = Boolean(block || common?.closest(CODE_SPAN));
  return {
    quote: hostMarkdown(web, selected.start) ?? selection?.toString() ?? "",
    code: inCode ? { language: block?.getAttribute(CODE_LANGUAGE_ATTRIBUTE) ?? null } : null,
  };
}

function setStyle(element: DomElement, style: Record<string, string>): void {
  for (const [property, value] of Object.entries(style)) element.style[property] = value;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

// The last line of the range, where the selection usually ends.
function endRect(range: DomRange): DomRect {
  const rects = range.getClientRects();
  return rects.length > 0 ? rects[rects.length - 1] : range.getBoundingClientRect();
}

/** Where a card opens: under a passage in a reply, or over a chip in the message box. */
interface CardPlacement {
  anchor: DomRect;
  side: "below" | "above";
  comment: string;
  onSave(comment: string): void;
  onClose?(): void;
}

// Lucide's message-square-quote, drawn in the button's text colour.
const QUOTE_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 12a2 2 0 0 0 2-2V8H8"/><path d="M14 12a2 2 0 0 0 2-2V8h-2"/></svg>';

/** A chip in a message box, with the accessibility labels its buttons carry. */
export interface ChipPress {
  labels: string[];
  agentId: string | null;
  /** Opens the comment card over the chip. */
  openCard(card: Omit<CardPlacement, "anchor" | "side">): void;
}

/**
 * Adds "Chat about this" to text selected in agent replies. The button opens a card for a comment;
 * saving calls `onSave` with the passage, the comment and the agent whose chat it is in (null when
 * the page does not tell). A press on a plugin chip in a message box goes to `onChip`, which
 * returns whether the chip is one of this plugin's; Paseo's own handling of the press is skipped
 * then. Returns the stop. Does nothing on the mobile apps.
 */
export function watchChatSelections(
  onSave: (selection: ChatSelection, agentId: string | null) => void,
  onChip: (press: ChipPress) => boolean,
): () => void {
  if (Platform.OS !== "web") return () => {};
  const web = globalThis as unknown as Web;
  const { document } = web;

  let button: DomElement | null = null;
  let card: DomElement | null = null;
  let closeCurrent: (() => void) | null = null;

  const highlight = (range: DomRange | null) => {
    const highlights = web.CSS?.highlights;
    if (!highlights || !web.Highlight) return;
    if (range) highlights.set(SELECTION_HIGHLIGHT, new web.Highlight(range));
    else highlights.delete(SELECTION_HIGHLIGHT);
  };

  const hideButton = () => {
    button?.remove();
    button = null;
  };

  const closeCard = () => {
    const close = closeCurrent;
    card?.remove();
    card = null;
    closeCurrent = null;
    close?.();
  };

  const openCard = ({ anchor, side, comment, onSave: save, onClose }: CardPlacement) => {
    closeCard();
    hideButton();
    card = document.createElement("div");
    card.setAttribute("data-better-chat-card", "");
    const left = clamp(anchor.left, GAP, web.innerWidth - CARD_WIDTH - GAP);
    const below = anchor.bottom + GAP;
    const fitsBelow = below + CARD_HEIGHT < web.innerHeight;
    const position: Record<string, string> =
      side === "below" && fitsBelow
        ? { top: `${below}px` }
        : { bottom: `${web.innerHeight - anchor.top + GAP}px` };
    setStyle(card, {
      position: "fixed",
      left: `${left}px`,
      ...position,
      width: `${CARD_WIDTH}px`,
      zIndex: "10000",
      boxSizing: "border-box",
      padding: "12px",
      borderRadius: "12px",
      border: `1px solid ${BORDER}`,
      background: SURFACE,
      boxShadow: "0 12px 32px rgba(0, 0, 0, 0.35)",
    });

    const field = document.createElement("textarea") as DomTextArea;
    field.placeholder = "What about this?";
    field.rows = 4;
    field.value = comment;
    setStyle(field, {
      display: "block",
      boxSizing: "border-box",
      width: "100%",
      minHeight: "110px",
      resize: "vertical",
      padding: "10px 12px",
      borderRadius: "8px",
      border: `1px solid ${BORDER}`,
      background: FIELD,
      color: FOREGROUND,
      fontFamily: FONT,
      fontSize: "15px",
      lineHeight: "1.5",
      outline: "none",
    });
    field.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeCard();
      } else if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        event.stopPropagation();
        const value = field.value;
        closeCard();
        save(value);
      }
    });
    card.appendChild(field);
    closeCurrent = onClose ?? null;
    document.body.appendChild(card);
    field.focus();
    // Puts the cursor after an existing comment.
    field.setSelectionRange(field.value.length, field.value.length);
  };

  const openSelectionCard = (selected: Selected) => {
    const passage = quoteOf(web, selected);
    highlight(selected.range);
    web.getSelection()?.removeAllRanges();
    openCard({
      anchor: endRect(selected.range),
      side: "below",
      comment: "",
      onSave: (comment) => onSave({ ...passage, comment }, selected.agentId),
      onClose: () => highlight(null),
    });
  };

  const showButton = (selected: Selected) => {
    hideButton();
    const rect = endRect(selected.range);
    button = document.createElement("button");
    button.setAttribute("data-better-chat-chat-about", "");
    button.innerHTML = QUOTE_ICON;
    // The icon is all it shows, so the name goes to the tooltip and to screen readers.
    button.setAttribute("aria-label", "Chat about this");
    button.setAttribute("title", "Chat about this");
    setStyle(button, {
      position: "fixed",
      left: `${clamp(rect.right - 18, GAP, web.innerWidth - 36 - GAP)}px`,
      top: `${clamp(rect.bottom + GAP, GAP, web.innerHeight - 48)}px`,
      zIndex: "10000",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: "36px",
      height: "36px",
      padding: "0",
      borderRadius: "8px",
      border: "none",
      background: ACCENT,
      color: ACCENT_FOREGROUND,
      cursor: "pointer",
      boxShadow: "0 6px 16px rgba(0, 0, 0, 0.3)",
    });
    // Keeps the selection: a press would otherwise collapse it before the click.
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      openSelectionCard(selected);
    });
    document.body.appendChild(button);
  };

  // After a mouse or keyboard selection ends, once the browser has updated it.
  const onSelectionEnd = (event: DomEvent) => {
    const target = elementOf(event.target);
    if (target && (button?.contains(target) || card?.contains(target))) return;
    web.setTimeout(() => {
      if (card) return;
      const selected = readSelection(web);
      if (selected) showButton(selected);
      else hideButton();
    }, 0);
  };

  const onSelectionChange = () => {
    if (button && !readSelection(web)) hideButton();
  };

  const onPointerDown = (event: DomEvent) => {
    const target = elementOf(event.target);
    if (card && !card.contains(target)) closeCard();
    if (button && !button.contains(target)) hideButton();
  };

  // A press on a chip's body opens its card. The chip's remove button shows only an icon, so a
  // button with text of its own is the body.
  const onClick = (event: DomEvent) => {
    const pressed = elementOf(event.target)?.closest("button");
    const chip = pressed?.closest(CHIP);
    if (!pressed || !chip || !pressed.textContent?.trim()) return;
    const labels = [chip, ...Array.from(chip.querySelectorAll("[aria-label]"))]
      .map((element) => element.getAttribute("aria-label"))
      .filter((label): label is string => Boolean(label));
    const anchor = chip.getBoundingClientRect();
    const handled = onChip({
      labels,
      agentId: agentIdAround(chip),
      openCard: (placement) => openCard({ ...placement, anchor, side: "above" }),
    });
    if (handled) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  // The button and card stay where they were drawn, so the button goes when the chat scrolls.
  // Typing in the card does not scroll anything.
  const onScroll = (event: DomEvent) => {
    if (card?.contains(elementOf(event.target))) return;
    hideButton();
  };

  document.addEventListener("mouseup", onSelectionEnd);
  document.addEventListener("keyup", onSelectionEnd);
  document.addEventListener("selectionchange", onSelectionChange);
  document.addEventListener("mousedown", onPointerDown, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("scroll", onScroll, true);

  return () => {
    document.removeEventListener("mouseup", onSelectionEnd);
    document.removeEventListener("keyup", onSelectionEnd);
    document.removeEventListener("selectionchange", onSelectionChange);
    document.removeEventListener("mousedown", onPointerDown, true);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("scroll", onScroll, true);
    hideButton();
    closeCard();
  };
}

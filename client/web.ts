import { Platform } from "react-native";
import {
  TOOL_ATTRIBUTE,
  TOOL_ICON_ATTRIBUTE,
  TOOL_LABEL_ATTRIBUTE,
  TOOL_ROW,
  toolKeyFromLabel,
} from "./tool-key";

// This plugin typechecks without the DOM library. Declare only what this module uses.
interface DomNode {
  nodeType: number;
  textContent: string | null;
  parentElement: DomElement | null;
}
interface DomElement extends DomNode {
  isConnected: boolean;
  childNodes: ArrayLike<DomNode>;
  getAttribute(name: string): string | null;
  hasAttribute(name: string): boolean;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  matches(selectors: string): boolean;
  closest(selectors: string): DomElement | null;
  querySelector(selectors: string): DomElement | null;
  querySelectorAll(selectors: string): ArrayLike<DomElement>;
}
interface StyleElement {
  textContent: string | null;
  remove(): void;
}
interface DomMutationRecord {
  target: DomNode;
  addedNodes: ArrayLike<DomNode>;
}
interface FocusableElement extends DomElement {
  tagName: string;
  isContentEditable: boolean;
  getClientRects(): ArrayLike<unknown>;
  checkVisibility?(options?: { visibilityProperty?: boolean }): boolean;
  focus(): void;
}
declare const document: {
  head: { appendChild(node: StyleElement): void };
  body: DomElement;
  activeElement: FocusableElement | null;
  createElement(tag: "style"): StyleElement;
  querySelectorAll(selectors: string): ArrayLike<DomElement>;
  hasFocus(): boolean;
};
declare const window: {
  addEventListener(type: "focus", listener: () => void): void;
  removeEventListener(type: "focus", listener: () => void): void;
  getSelection(): { isCollapsed: boolean } | null;
};
declare const IntersectionObserver: new (
  callback: (entries: ArrayLike<{ target: DomElement; isIntersecting: boolean }>) => void,
) => {
  observe(target: DomElement): void;
  disconnect(): void;
};
declare const MutationObserver: new (callback: (records: ArrayLike<DomMutationRecord>) => void) => {
  observe(
    target: DomElement,
    options: { childList: boolean; subtree: boolean; characterData: boolean },
  ): void;
  disconnect(): void;
};
declare function requestAnimationFrame(callback: () => void): number;
declare function cancelAnimationFrame(handle: number): void;

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

function addStyle(css: string): StyleElement {
  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);
  return style;
}

function ownText(element: DomElement): string {
  let text = "";
  for (let i = 0; i < element.childNodes.length; i++) {
    const node = element.childNodes[i];
    if (node.nodeType === TEXT_NODE) text += node.textContent ?? "";
  }
  return text;
}

// The label is the first element in the row with text of its own; the icon is its first svg.
function labelOf(row: DomElement): DomElement | null {
  const elements = row.querySelectorAll("*");
  for (let i = 0; i < elements.length; i++) {
    if (ownText(elements[i]).trim() !== "") return elements[i];
  }
  return null;
}

// Marks `keep` and nothing else in `row` with `attribute`, so a row whose label changes (e.g.
// "Create agent" → "Created agent") or whose details expand doesn't keep stale marks.
function markOnly(row: DomElement, attribute: string, keep: DomElement | null): void {
  const marked = row.querySelectorAll(`[${attribute}]`);
  for (let i = 0; i < marked.length; i++) {
    if (marked[i] !== keep) marked[i].removeAttribute(attribute);
  }
  if (keep && !keep.hasAttribute(attribute)) keep.setAttribute(attribute, "");
}

function tagToolRow(row: DomElement): void {
  const label = labelOf(row);
  const key = label ? toolKeyFromLabel(ownText(label)) : null;
  markOnly(row, TOOL_LABEL_ATTRIBUTE, key ? label : null);
  markOnly(row, TOOL_ICON_ATTRIBUTE, key ? row.querySelector("svg") : null);
  if (key === null) row.removeAttribute(TOOL_ATTRIBUTE);
  else if (row.getAttribute(TOOL_ATTRIBUTE) !== key) row.setAttribute(TOOL_ATTRIBUTE, key);
}

function untagAll(): void {
  for (const attribute of [TOOL_ATTRIBUTE, TOOL_LABEL_ATTRIBUTE, TOOL_ICON_ATTRIBUTE]) {
    const tagged = document.querySelectorAll(`[${attribute}]`);
    for (let i = 0; i < tagged.length; i++) tagged[i].removeAttribute(attribute);
  }
}

// CSS can't match on text, so this marks every tool row with its tool key, also rows that appear
// or change later, once per animation frame. Returns the stop, which removes every mark.
function watchToolRows(): () => void {
  const pending = new Set<DomElement>();
  let frame: number | null = null;
  const flush = () => {
    frame = null;
    for (const row of pending) if (row.isConnected) tagToolRow(row);
    pending.clear();
  };
  const addOwner = (node: DomNode) => {
    const element = node.nodeType === ELEMENT_NODE ? (node as DomElement) : node.parentElement;
    const row = element?.closest(TOOL_ROW);
    if (row) pending.add(row);
  };
  const observer = new MutationObserver((records) => {
    for (let i = 0; i < records.length; i++) {
      addOwner(records[i].target);
      const added = records[i].addedNodes;
      for (let j = 0; j < added.length; j++) {
        if (added[j].nodeType !== ELEMENT_NODE) continue;
        const element = added[j] as DomElement;
        if (element.matches(TOOL_ROW)) pending.add(element);
        const inner = element.querySelectorAll(TOOL_ROW);
        for (let k = 0; k < inner.length; k++) pending.add(inner[k]);
      }
    }
    if (pending.size > 0 && frame === null) frame = requestAnimationFrame(flush);
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  const initial = document.querySelectorAll(TOOL_ROW);
  for (let i = 0; i < initial.length; i++) tagToolRow(initial[i]);

  return () => {
    observer.disconnect();
    if (frame !== null) cancelAnimationFrame(frame);
    pending.clear();
    untagAll();
  };
}

/**
 * Adds `css` to the app's page, marks tool rows with their tool key for it, and returns the
 * removal.
 *
 * Paseo has no API for styling its chat, so the rules target the chat's test IDs and markup, and a
 * Paseo release that renames them turns the styling off. The mobile apps have no stylesheet, so
 * this does nothing there.
 */
export function injectStyles(css: string): () => void {
  if (Platform.OS !== "web") return () => {};

  const style = addStyle(css);
  const stopWatching = watchToolRows();

  return () => {
    stopWatching();
    style.remove();
  };
}

const EDITABLE_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);
/** Paseo's terminal; xterm's input textarea sits inside it. */
const TERMINAL = '[data-testid="terminal-surface"]';
const TERMINAL_INPUT = ".xterm-helper-textarea";

function isVisible(element: DomElement): boolean {
  const focusable = element as FocusableElement;
  if (focusable.checkVisibility) return focusable.checkVisibility({ visibilityProperty: true });
  return focusable.getClientRects().length > 0;
}

// True while the window has focus, no visible text field (a composer, a terminal, a file editor, a
// search box) has it, and no text is selected, so moving the cursor takes nothing from the user.
function mayTakeFocus(): boolean {
  if (!document.hasFocus()) return false;
  const active = document.activeElement;
  const editable = active && (EDITABLE_TAGS.has(active.tagName) || active.isContentEditable);
  if (editable && isVisible(active)) return false;
  return window.getSelection()?.isCollapsed !== false;
}

// `hint` is a terminal that just came on screen. Without one, only a terminal that is alone on
// screen counts, since nothing tells which of several split terminals is in the focused pane.
function terminalToFocus(hint: DomElement | null): DomElement | null {
  if (hint && hint.isConnected && isVisible(hint)) return hint;
  const visible = Array.from(document.querySelectorAll(TERMINAL)).filter(isVisible);
  return visible.length === 1 ? visible[0] : null;
}

// Calls `onShown` with each terminal that comes on screen: one that mounts visible, or a hidden one
// that is shown, e.g. on a workspace or tab switch. Returns the stop.
function watchTerminals(onShown: (terminal: DomElement) => void): () => void {
  const visibility = new IntersectionObserver((entries) => {
    for (let i = 0; i < entries.length; i++) {
      if (entries[i].isIntersecting) onShown(entries[i].target);
    }
  });
  const observeWithin = (root: DomElement) => {
    if (root.matches(TERMINAL)) visibility.observe(root);
    const inner = root.querySelectorAll(TERMINAL);
    for (let i = 0; i < inner.length; i++) visibility.observe(inner[i]);
  };
  const mounts = new MutationObserver((records) => {
    for (let i = 0; i < records.length; i++) {
      const added = records[i].addedNodes;
      for (let j = 0; j < added.length; j++) {
        if (added[j].nodeType === ELEMENT_NODE) observeWithin(added[j] as DomElement);
      }
    }
  });
  mounts.observe(document.body, { childList: true, subtree: true, characterData: false });
  observeWithin(document.body);
  return () => {
    mounts.disconnect();
    visibility.disconnect();
  };
}

/**
 * Puts the cursor where the user types next: `focusComposer` gets the first try and returns whether
 * it found a composer; otherwise the visible terminal gets it. Runs when the app window gets focus
 * back, when a terminal comes on screen, and on each call of the returned `request`, once per
 * animation frame, and only when no visible text field has the cursor. Returns the request and the
 * stop. Does nothing on the mobile apps.
 */
export function watchInputFocus(focusComposer: () => boolean): {
  request: () => void;
  stop: () => void;
} {
  if (Platform.OS !== "web") return { request: () => {}, stop: () => {} };

  let frame: number | null = null;
  let shownTerminal: DomElement | null = null;
  const request = () => {
    if (frame !== null) return;
    // Wait a frame, so the browser has given focus back to the element that had it and the new
    // screen has rendered.
    frame = requestAnimationFrame(() => {
      frame = null;
      const hint = shownTerminal;
      shownTerminal = null;
      if (!mayTakeFocus() || focusComposer()) return;
      const input = terminalToFocus(hint)?.querySelector(TERMINAL_INPUT) as FocusableElement | null;
      input?.focus();
    });
  };
  const stopTerminals = watchTerminals((terminal) => {
    shownTerminal = terminal;
    request();
  });
  window.addEventListener("focus", request);

  return {
    request,
    stop: () => {
      window.removeEventListener("focus", request);
      stopTerminals();
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
    },
  };
}

// Paseo's styling library (Unistyles) writes every colour of the active theme onto the page as a
// CSS variable named after its theme key, e.g. colors.terminal.yellow → --colors-terminal-yellow.
// The terminal palette exists in every theme, light and dark, so these colours follow theme
// changes.
import {
  TOOL_ATTRIBUTE,
  TOOL_ICON_ATTRIBUTE,
  TOOL_LABEL_ATTRIBUTE,
  type ToolKey,
} from "./tool-key";
import { SELECTION_HIGHLIGHT } from "./web/chat-about";

const TERMINAL = (name: string) => `var(--colors-terminal-${name})`;
const EXTRA_MUTED = "var(--colors-foreground-extra-muted)";
const SURFACE_3 = "var(--colors-surface3)";
// Not every theme sets a bright accent, so fall back to the accent.
const ACCENT_BRIGHT = "var(--colors-accent-bright, var(--colors-accent))";

const REPLY = '[data-testid="assistant-message"]';

const HEADINGS: ReadonlyArray<[tag: string, colour: string]> = [
  ["h1", TERMINAL("yellow")],
  ["h2", TERMINAL("blue")],
  ["h3", TERMINAL("cyan")],
  ["h4", TERMINAL("magenta")],
];

const HEADING_CSS = HEADINGS.map(
  ([tag, colour]) => `${REPLY} ${tag}, ${REPLY} ${tag} * { color: ${colour} !important; }`,
).join("\n");

const BOLD_CSS = `${REPLY} strong, ${REPLY} strong * { color: ${TERMINAL("bright-yellow")} !important; }`;

// Inline code only: not code blocks, and not file paths Paseo renders as code inside a link, which
// keep the link colour.
const INLINE_CODE_CSS = `${REPLY} code:not(:where(pre *, [data-paseo-markdown-tag="pre"] *, a *)) { color: ${TERMINAL("bright-red")} !important; }`;

// Links, including file paths Paseo renders as code inside a link.
const LINK_CSS = `${REPLY} a, ${REPLY} a * { color: ${TERMINAL("bright-cyan")} !important; }`;

const QUOTE_CSS = `${REPLY} blockquote {
  border-left: 3px solid ${TERMINAL("red")} !important;
  background-color: color-mix(in srgb, ${TERMINAL("red")} 6%, transparent) !important;
}`;

// Bullets and numbers of lists.
const LIST_MARKER_CSS = `${REPLY} li::marker { color: ${EXTRA_MUTED} !important; }`;

// One colour per tool kind, for the icon and label of its tool rows only, so expanded details and
// error icons keep Paseo's colours. client/web.ts marks the rows.
const TOOL_COLOURS: Record<ToolKey, string> = {
  shell: TERMINAL("green"),
  read: TERMINAL("bright-cyan"),
  edit: TERMINAL("yellow"),
  write: TERMINAL("bright-red"),
  search: TERMINAL("magenta"),
  fetch: TERMINAL("cyan"),
  terminal: TERMINAL("bright-blue"),
  task: TERMINAL("red"),
  plan: TERMINAL("blue"),
  thinking: EXTRA_MUTED,
  "worktree-setup": TERMINAL("bright-green"),
  skill: TERMINAL("bright-magenta"),
  mcp: TERMINAL("bright-yellow"),
};

const TOOL_CSS = [
  ...Object.entries(TOOL_COLOURS).map(
    ([key, colour]) => `[${TOOL_ATTRIBUTE}="${key}"] { --better-chat-tool: ${colour}; }`,
  ),
  `[${TOOL_ATTRIBUTE}] [${TOOL_LABEL_ATTRIBUTE}] { color: var(--better-chat-tool) !important; }`,
  `[${TOOL_ATTRIBUTE}] [${TOOL_ICON_ATTRIBUTE}], [${TOOL_ATTRIBUTE}] [${TOOL_ICON_ATTRIBUTE}] * { color: var(--better-chat-tool) !important; stroke: var(--better-chat-tool) !important; }`,
].join("\n");

// Your own messages: user-message > content > bubble. A message another agent sent also has a
// sender button in its content, so it keeps Paseo's look.
const OWN_MESSAGE = '[data-testid="user-message"]:not(:has(> div > :is(button, [role="button"])))';

const OWN_MESSAGE_CSS = `${OWN_MESSAGE} > div > div:has([data-message-text]) {
  background-color: color-mix(in srgb, ${ACCENT_BRIGHT} 17%, transparent) !important;
  border: 1.5px solid color-mix(in srgb, ${ACCENT_BRIGHT} 75%, transparent) !important;
}
${OWN_MESSAGE} > div::before {
  content: "You";
  color: ${ACCENT_BRIGHT};
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
  margin-bottom: 6px;
  padding-right: 4px;
}`;

// The chat outline rail has one dash per message you sent: soft in your message colour, the current
// one and the hovered one solid.
const OUTLINE_TICK = '[data-testid^="chat-outline-tick-"]';

const OUTLINE_CSS = `${OUTLINE_TICK} > div { background-color: color-mix(in srgb, ${ACCENT_BRIGHT} 45%, transparent) !important; }
${OUTLINE_TICK}[aria-selected="true"] > div, ${OUTLINE_TICK}:hover > div { background-color: ${ACCENT_BRIGHT} !important; }`;

// Open Thinking reads as background: no box, dim italic text, a line down the left. A tool row is
// its header (the div holding the button) followed by its body while open.
const THINKING = `[${TOOL_ATTRIBUTE}="thinking"]`;

const THINKING_CSS = `${THINKING} > div:first-child {
  background-color: transparent !important;
  border-color: transparent !important;
}
${THINKING} > div:not(:first-child) {
  border: 0 !important;
  border-left: 2px solid ${SURFACE_3} !important;
  border-radius: 0 !important;
  margin-left: 12px !important;
}
${THINKING} > div:not(:first-child) * {
  background-color: transparent !important;
  color: ${EXTRA_MUTED} !important;
  font-style: italic !important;
}`;

// The passage of an open "Chat about this" card.
const SELECTION_CSS = `::highlight(${SELECTION_HIGHLIGHT}) {
  background-color: color-mix(in srgb, ${ACCENT_BRIGHT} 35%, transparent);
}`;

export const CHAT_CSS = [
  HEADING_CSS,
  BOLD_CSS,
  INLINE_CODE_CSS,
  LINK_CSS,
  QUOTE_CSS,
  LIST_MARKER_CSS,
  TOOL_CSS,
  OWN_MESSAGE_CSS,
  OUTLINE_CSS,
  THINKING_CSS,
  SELECTION_CSS,
].join("\n\n");

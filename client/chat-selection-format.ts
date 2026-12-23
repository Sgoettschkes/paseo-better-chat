/** A passage the user selected in an agent reply, with their comment on it. */
export interface ChatSelection {
  /** Markdown when Paseo could serialize the selection, rendered text otherwise. */
  quote: string;
  /** Set when the passage is code; `language` is the code block's, when it has one. */
  code: { language: string | null } | null;
  comment: string;
}

function normalize(text: string): string {
  return text
    .replace(/\u00a0/g, " ")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/^\n+|\n+$/g, "");
}

/**
 * The text the agent receives for one selection: the block format of the Annotations plugin by
 * neunzig-zehn, which follows the one Paseo sends annotated browser elements in.
 */
export function formatChatSelection({ quote, code, comment }: ChatSelection): string {
  const text = code ? normalize(quote) : normalize(quote).trim();
  const parts = [`text: ${JSON.stringify(text)}`];
  if (code) parts.push(`code: ${code.language ?? "true"}`);
  const feedback = comment.trim();
  if (feedback) parts.push(`feedback: ${feedback.replace(/\n/g, "\n  ")}`);
  return ['<chat-selection from="assistant">', ...parts.map((part) => `  ${part}`), "</chat-selection>"].join(
    "\n",
  );
}

/** One line of `text`, at most `limit` characters, for the chip. */
export function excerpt(text: string, limit: number): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > limit ? `${line.slice(0, limit - 1).trimEnd()}…` : line;
}

const OPEN_TAG = '<chat-selection from="assistant">';
const CLOSE_TAG = "</chat-selection>";

/** The selection `formatChatSelection` wrote `text` from, or null when `text` is not one. */
export function parseChatSelection(text: string): ChatSelection | null {
  const lines = text.split("\n");
  if (lines[0] !== OPEN_TAG || lines[lines.length - 1] !== CLOSE_TAG) return null;
  let quote: string | null = null;
  let code: ChatSelection["code"] = null;
  const feedback: string[] = [];
  for (const line of lines.slice(1, -1)) {
    if (feedback.length > 0) feedback.push(line.startsWith("  ") ? line.slice(2) : line);
    else if (line.startsWith("  text: ")) {
      try {
        const value: unknown = JSON.parse(line.slice("  text: ".length));
        if (typeof value === "string") quote = value;
      } catch {
        return null;
      }
    } else if (line.startsWith("  code: ")) {
      const language = line.slice("  code: ".length);
      code = { language: language === "true" ? null : language };
    } else if (line.startsWith("  feedback: ")) feedback.push(line.slice("  feedback: ".length));
  }
  return quote === null ? null : { quote, code, comment: feedback.join("\n") };
}

export type RichTextToken =
  | { type: "text"; value: string }
  | { type: "hashtag"; tag: string; raw: string }
  | { type: "mention"; username: string; raw: string };

const TAG_REGEX = /^[a-z0-9_]{1,50}$/;

// Match `#tag` (1–50 chars) or `@username` (3–24 chars matching USERNAME_REGEX)
// only at the start of text or after whitespace/opening punctuation so emails
// (`maya@pulse.demo`) and URL anchors (`site.com#top`) are never turned into links.
const TOKEN_REGEX = /(^|[\s([{"'“‘—–-])(#([a-zA-Z0-9_]{1,50})|@([a-zA-Z0-9_]{3,24}))(?![a-zA-Z0-9_])/g;

/** Normalizes a hashtag parameter (strips optional `#`, lowercases, validates). */
export function normalizeTag(raw: string): string {
  const cleaned = raw.trim().replace(/^#+/, "").toLowerCase();
  return TAG_REGEX.test(cleaned) ? cleaned : "";
}

/** Splits plain text into safe JSX-renderable tokens (text, `#hashtag`, `@mention`). */
export function tokenizeRichText(text: string): RichTextToken[] {
  if (!text) return [];

  const tokens: RichTextToken[] = [];
  let lastIndex = 0;

  TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_REGEX.exec(text)) !== null) {
    const prefix = match[1] ?? "";
    const fullToken = match[2] ?? "";
    const hashtag = match[3];
    const mention = match[4];

    const tokenStart = match.index + prefix.length;
    if (tokenStart > lastIndex) {
      tokens.push({ type: "text", value: text.slice(lastIndex, tokenStart) });
    }

    if (hashtag) {
      tokens.push({
        type: "hashtag",
        tag: hashtag.toLowerCase(),
        raw: fullToken,
      });
    } else if (mention) {
      tokens.push({
        type: "mention",
        username: mention.toLowerCase(),
        raw: fullToken,
      });
    }

    lastIndex = tokenStart + fullToken.length;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: "text", value: text.slice(lastIndex) });
  }

  return tokens;
}

/** Checks whether text contains an exact `#tag` token (so `#cat` does not match `#caterpillar`). */
export function hasHashtag(text: string | null | undefined, tag: string): boolean {
  if (!text) return false;
  const normalized = normalizeTag(tag);
  if (!normalized) return false;

  return tokenizeRichText(text).some(
    (token) => token.type === "hashtag" && token.tag === normalized
  );
}

/** Extracts unique lowercase hashtag names (without `#`) from plain text. */
export function extractHashtags(text: string | null | undefined): string[] {
  if (!text) return [];
  const tags = new Set<string>();
  for (const token of tokenizeRichText(text)) {
    if (token.type === "hashtag") {
      tags.add(token.tag);
    }
  }
  return Array.from(tags);
}

/** Extracts unique lowercase mentioned usernames (without `@`) from plain text. */
export function extractMentions(text: string | null | undefined): string[] {
  if (!text) return [];
  const usernames = new Set<string>();
  for (const token of tokenizeRichText(text)) {
    if (token.type === "mention") {
      usernames.add(token.username);
    }
  }
  return Array.from(usernames);
}

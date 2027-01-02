import Link from "next/link";
import { tokenizeRichText } from "@/lib/rich-text";

interface RichTextProps {
  text: string;
}

/**
 * Safely renders plain user text with clickable `#hashtag` and `@mention` links.
 * Uses pure React elements (no `dangerouslySetInnerHTML`) so untrusted text cannot inject HTML.
 */
export function RichText({ text }: RichTextProps) {
  const tokens = tokenizeRichText(text);

  return (
    <>
      {tokens.map((token, index) => {
        if (token.type === "hashtag") {
          return (
            <Link
              key={index}
              href={`/tags/${token.tag}`}
              className="text-sky-600 hover:underline dark:text-sky-400"
            >
              {token.raw}
            </Link>
          );
        }

        if (token.type === "mention") {
          return (
            <Link
              key={index}
              href={`/u/${token.username}`}
              className="font-medium text-sky-600 hover:underline dark:text-sky-400"
            >
              {token.raw}
            </Link>
          );
        }

        return <span key={index}>{token.value}</span>;
      })}
    </>
  );
}

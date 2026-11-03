import { Fragment, type ReactNode } from "react";
import { parseInlineMarkdown, type InlineToken } from "@/lib/inline-markdown";

export type HarvardInlineMarkdownProps = {
  text: string;
};

const renderTokens = (tokens: InlineToken[]): ReactNode =>
  tokens.map((token, index) => {
    switch (token.type) {
      case "text":
        return <Fragment key={index}>{token.text}</Fragment>;
      case "strong":
        return (
          <strong key={index} className="font-bold">
            {renderTokens(token.children)}
          </strong>
        );
      case "em":
        return <em key={index}>{renderTokens(token.children)}</em>;
      case "link":
        return (
          <a key={index} className="underline" href={token.href} target="_blank" rel="noopener noreferrer">
            {renderTokens(token.children)}
          </a>
        );
    }
  });

/** Free text with its limited Markdown shown as bold, italic and links that open in a new tab. Everything else shows as typed, as text. */
export function HarvardInlineMarkdown({ text }: HarvardInlineMarkdownProps) {
  return renderTokens(parseInlineMarkdown(text));
}

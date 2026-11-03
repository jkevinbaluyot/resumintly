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
    }
  });

/** Free text with its limited Markdown shown as bold and italic. Everything else shows as typed, as text. */
export function HarvardInlineMarkdown({ text }: HarvardInlineMarkdownProps) {
  return renderTokens(parseInlineMarkdown(text));
}

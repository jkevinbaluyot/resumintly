import type { ReactNode } from "react";
import { HarvardLink } from "@/components/harvard-template/harvard-link";
import { parseInlineMarkdown, type InlineToken } from "@/lib/inline-markdown";

export type HarvardInlineMarkdownProps = {
  text: string;
  /** Shows links as underlined text with no link. */
  decorative?: boolean;
};

const renderTokens = (tokens: InlineToken[], decorative: boolean): ReactNode =>
  tokens.map((token, index) => {
    switch (token.type) {
      case "text":
        return token.text;
      case "strong":
        return (
          <strong key={index} className="font-bold">
            {renderTokens(token.children, decorative)}
          </strong>
        );
      case "em":
        return <em key={index}>{renderTokens(token.children, decorative)}</em>;
      case "link":
        return (
          <HarvardLink key={index} href={token.href} decorative={decorative}>
            {renderTokens(token.children, decorative)}
          </HarvardLink>
        );
    }
  });

/** Free text with its limited Markdown shown as bold, italic and links that open in a new tab. Everything else shows as typed, as text. */
export function HarvardInlineMarkdown({ text, decorative = false }: HarvardInlineMarkdownProps) {
  return renderTokens(parseInlineMarkdown(text), decorative);
}

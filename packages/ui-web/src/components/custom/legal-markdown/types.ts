export type TLegalMarkdownProps = {
  /** Limited Markdown from the API (never HTML). */
  content: string;
  /** Inside a dialog the title is already a heading 2: shift headings one level down. */
  nested?: boolean;
  className?: string;
};

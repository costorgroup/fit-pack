export type TLegalReviewDocument = {
  id: string;
  type: string;
  title: string;
  versionLabel: string;
  effectiveAt: string | null;
  changeSummary: string | null;
  content: string;
  pendingLegalReview: boolean;
};

export type TLegalReviewItem = {
  action: 'ACCEPTED' | 'ACKNOWLEDGED';
  document: TLegalReviewDocument;
};

export type TLegalReviewDialogProps = {
  open: boolean;
  /** Outstanding confirmations, as returned by GET /v1/legal/status. */
  items: readonly TLegalReviewItem[];
  /** Records the confirmations; resolves once the server confirms (rejects on failure). */
  onConfirm: (
    items: { documentVersionId: string; action: TLegalReviewItem['action'] }[],
  ) => Promise<void>;
  onSignOut: () => void;
  /** Where the full document can be opened (new tab). */
  documentHref: (item: TLegalReviewItem) => string;
  supportHref: string;
  /** Pages that stay usable without confirming (billing, privacy rights…). */
  links?: readonly { href: string; label: string }[];
  /** Server error to show (e.g. a newer version was published meanwhile). */
  error?: string | null;
};

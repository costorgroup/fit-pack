export type TLegalDocumentDialogProps = {
  open: boolean;
  onClose: () => void;
  /** `null` while loading or when nothing is published. */
  document: {
    title: string;
    versionLabel: string;
    effectiveAt: string | null;
    content: string;
    pendingLegalReview: boolean;
  } | null;
  loading?: boolean;
  fallbackTitle: string;
};

/** Drag payloads of the menu builder (native HTML5 drag and drop). */
export type TDragItem =
  | { type: 'recipe'; recipeVersionId: string }
  | { type: 'option'; optionId: string };

const MIME = 'application/x-fitpack-menu';

export const startDrag = (event: React.DragEvent, item: TDragItem) => {
  event.dataTransfer.setData(MIME, JSON.stringify(item));
  // Plain text too: some browsers only start a drag with a text payload.
  event.dataTransfer.setData(
    'text/plain',
    item.type === 'recipe' ? item.recipeVersionId : item.optionId,
  );
  event.dataTransfer.effectAllowed = item.type === 'recipe' ? 'copy' : 'move';
};

export const readDrag = (event: React.DragEvent): TDragItem | null => {
  try {
    const raw = event.dataTransfer.getData(MIME);
    return raw ? (JSON.parse(raw) as TDragItem) : null;
  } catch {
    return null;
  }
};

/** Drop targets accept only our payloads (dataTransfer.types is readable during dragover). */
export const isOurDrag = (event: React.DragEvent) => event.dataTransfer.types.includes(MIME);

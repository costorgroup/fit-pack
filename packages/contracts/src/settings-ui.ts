/** Lower case without Serbian diacritics, so "obavestenja" matches "Obaveštenja". */
export const foldText = (text: string) =>
  text
    .toLowerCase()
    .replace(/[čć]/g, 'c')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z')
    .replace(/đ/g, 'dj');

type TSearchable = { label: string; keywords: string };

/** Every row whose label, keywords or group title contains all the typed words. */
export const searchSettings = <TGroup extends { title: string; items: readonly TSearchable[] }>(
  groups: readonly TGroup[],
  query: string,
): { item: TGroup['items'][number]; group: TGroup }[] => {
  const words = foldText(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return groups.flatMap((group) =>
    group.items
      .filter((item) => {
        const hay = foldText(`${item.label} ${item.keywords} ${group.title}`);
        return words.every((w) => hay.includes(w));
      })
      .map((item) => ({ item, group })),
  );
};

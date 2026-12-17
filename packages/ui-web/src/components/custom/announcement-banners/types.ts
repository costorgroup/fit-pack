export type TAnnouncementBanner = {
  id: string;
  kind: string;
  title: string;
  body: string;
  /** ISO instant the banner stops being shown. */
  until: string | null;
};

export type TAnnouncementBannersProps = {
  items: readonly TAnnouncementBanner[];
  /** Key under which hidden banners are remembered in this browser. */
  storageKey?: string;
};

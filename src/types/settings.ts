export interface ReadingHistoryPluginSettings {
  booksFolder: string;
  defaultStatus: string;
}

export const DEFAULT_SETTINGS: ReadingHistoryPluginSettings = {
  booksFolder: "Books",
  defaultStatus: "read",
};

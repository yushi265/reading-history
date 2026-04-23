import { Plugin, TFile, WorkspaceLeaf } from "obsidian";

import { GoogleBooksService } from "./services/google-books-service";
import { NoteGenerator } from "./services/note-generator";
import { ReadingHistorySettingTab } from "./settings/setting-tab";
import type { Book } from "./types/book";
import type { ReadingHistoryPluginSettings } from "./types/settings";
import { DEFAULT_SETTINGS } from "./types/settings";
import { READING_HISTORY_VIEW_TYPE, ReadingHistorySearchView } from "./views/search-view";

export default class ReadingHistoryPlugin extends Plugin {
  settings: ReadingHistoryPluginSettings = DEFAULT_SETTINGS;

  private googleBooksService!: GoogleBooksService;
  private noteGenerator!: NoteGenerator;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.googleBooksService = new GoogleBooksService();
    this.noteGenerator = new NoteGenerator(this.app);

    this.registerView(
      READING_HISTORY_VIEW_TYPE,
      (leaf) => new ReadingHistorySearchView(leaf, this),
    );

    this.addRibbonIcon("book-open", "Reading History を開く", () => {
      void this.activateSearchView();
    });

    this.addSettingTab(new ReadingHistorySettingTab(this.app, this));

    this.addCommand({
      id: "register-book",
      name: "本を登録",
      callback: async () => {
        await this.activateSearchView();
      },
    });

    this.addCommand({
      id: "open-reading-history",
      name: "Reading History を開く",
      callback: async () => {
        await this.activateSearchView();
      },
    });
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  onunload(): void {
    this.app.workspace.detachLeavesOfType(READING_HISTORY_VIEW_TYPE);
  }

  async searchBooks(query: string): Promise<Book[]> {
    return this.googleBooksService.searchByTitle(query, this.settings.googleBooksApiKey);
  }

  async createBookNote(book: Book): Promise<TFile> {
    return this.noteGenerator.createBookNote(book, this.settings);
  }

  private async loadSettings(): Promise<void> {
    const loadedData = await this.loadData();
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...(loadedData ?? {}),
    };
  }

  private async activateSearchView(query = ""): Promise<void> {
    const leaf = await this.getOrCreateSearchLeaf();
    const view = leaf.view;

    if (view instanceof ReadingHistorySearchView) {
      await view.setQuery(query, false);
      view.focusSearch();
    }
  }

  private async getOrCreateSearchLeaf(): Promise<WorkspaceLeaf> {
    let leaf = this.app.workspace.getLeavesOfType(READING_HISTORY_VIEW_TYPE)[0];

    if (!leaf) {
      leaf = this.app.workspace.getLeaf(true);
      await leaf.setViewState({
        type: READING_HISTORY_VIEW_TYPE,
        active: true,
      });
    }

    await this.app.workspace.revealLeaf(leaf);
    return leaf;
  }
}

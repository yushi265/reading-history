import { ItemView, Notice, WorkspaceLeaf } from "obsidian";

import type ReadingHistoryPlugin from "../main";
import type { Book } from "../types/book";

export const READING_HISTORY_VIEW_TYPE = "reading-history-search";

export class ReadingHistorySearchView extends ItemView {
  private query = "";
  private books: Book[] = [];
  private selectedBook: Book | null = null;
  private isLoading = false;
  private isRegistering = false;
  private message = "検索したい本のタイトルを入力してください。";

  private searchInputEl: HTMLInputElement | null = null;
  private resultsCountEl: HTMLElement | null = null;
  private listEl: HTMLElement | null = null;
  private detailEl: HTMLElement | null = null;
  private searchButtonEl: HTMLButtonElement | null = null;

  constructor(leaf: WorkspaceLeaf, private readonly plugin: ReadingHistoryPlugin) {
    super(leaf);
  }

  getViewType(): string {
    return READING_HISTORY_VIEW_TYPE;
  }

  getDisplayText(): string {
    return "Reading History";
  }

  getIcon(): "book-open" {
    return "book-open";
  }

  async onOpen(): Promise<void> {
    this.render();
  }

  async onClose(): Promise<void> {
    this.contentEl.empty();
  }

  focusSearch(): void {
    window.setTimeout(() => {
      this.searchInputEl?.focus();
      this.searchInputEl?.select();
    }, 0);
  }

  async setQuery(query: string, search = false): Promise<void> {
    this.query = query;
    this.render();

    if (search && query.trim()) {
      await this.runSearch();
    }
  }

  private render(): void {
    const { contentEl } = this;

    contentEl.empty();
    contentEl.addClass("reading-history-view");

    const headerEl = contentEl.createDiv({ cls: "reading-history-view__header" });
    headerEl.createEl("h2", {
      cls: "reading-history-view__title",
      text: "Reading History",
    });
    headerEl.createEl("p", {
      cls: "reading-history-view__description",
      text: "本のタイトルで検索して、詳細を確認しながら読書履歴として登録します。",
    });

    const searchBarEl = contentEl.createDiv({ cls: "reading-history-search-bar" });
    this.searchInputEl = searchBarEl.createEl("input", {
      type: "text",
      placeholder: "本のタイトルを入力",
    });
    this.searchInputEl.value = this.query;

    this.searchButtonEl = searchBarEl.createEl("button", {
      cls: "mod-cta",
      text: this.isLoading ? "検索中..." : "検索",
    });
    this.searchButtonEl.disabled = this.isLoading;

    this.searchInputEl.addEventListener("input", () => {
      this.query = this.searchInputEl?.value ?? "";
    });
    this.searchInputEl.addEventListener("keydown", (event) => {
      if (this.isImeConfirm(event)) {
        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        void this.runSearch();
      }
    });
    this.searchButtonEl.addEventListener("click", () => {
      void this.runSearch();
    });

    const bodyEl = contentEl.createDiv({ cls: "reading-history-view__body" });

    const resultsPaneEl = bodyEl.createDiv({ cls: "reading-history-results" });
    const resultsHeaderEl = resultsPaneEl.createDiv({ cls: "reading-history-section-header" });
    resultsHeaderEl.createEl("h3", {
      cls: "reading-history-section-header__title",
      text: "候補一覧",
    });
    this.resultsCountEl = resultsHeaderEl.createDiv({
      cls: "reading-history-section-header__meta",
      text: this.buildResultsText(),
    });
    this.listEl = resultsPaneEl.createDiv({ cls: "reading-history-results__list" });

    const detailPaneEl = bodyEl.createDiv({ cls: "reading-history-detail" });
    const detailHeaderEl = detailPaneEl.createDiv({ cls: "reading-history-section-header" });
    detailHeaderEl.createEl("h3", {
      cls: "reading-history-section-header__title",
      text: "詳細",
    });
    detailHeaderEl.createDiv({
      cls: "reading-history-section-header__meta",
      text: this.selectedBook ? "選択中" : "未選択",
    });
    this.detailEl = detailPaneEl.createDiv({ cls: "reading-history-detail__body" });

    this.renderResults();
    this.renderDetail();
  }

  private renderResults(): void {
    if (!this.listEl || !this.resultsCountEl) {
      return;
    }

    this.resultsCountEl.setText(this.buildResultsText());
    this.listEl.empty();

    if (this.isLoading) {
      this.listEl.createDiv({
        cls: "reading-history-empty-state",
        text: "Google Books から検索しています...",
      });
      return;
    }

    if (!this.query.trim()) {
      this.listEl.createDiv({
        cls: "reading-history-empty-state",
        text: "検索キーワードを入力してください。",
      });
      return;
    }

    if (this.books.length === 0) {
      this.listEl.createDiv({
        cls: "reading-history-empty-state",
        text: this.message,
      });
      return;
    }

    for (const book of this.books) {
      const itemEl = this.listEl.createDiv({
        cls: this.selectedBook?.sourceId === book.sourceId
          ? "reading-history-result-card is-active"
          : "reading-history-result-card",
      });
      itemEl.setAttribute("role", "button");
      itemEl.setAttribute("tabindex", "0");

      const coverUrl = this.safeText(book.coverUrl);
      if (coverUrl) {
        const imageEl = itemEl.createEl("img", {
          cls: "reading-history-result-card__cover",
          attr: {
            src: coverUrl,
            alt: `${this.safeText(book.title) || "book"} cover`,
            loading: "lazy",
          },
        });
        imageEl.addEventListener("error", () => imageEl.addClass("is-hidden"));
      } else {
        itemEl.createDiv({
          cls: "reading-history-result-card__cover reading-history-result-card__cover--placeholder",
          text: "No Image",
        });
      }

      const contentEl = itemEl.createDiv({ cls: "reading-history-result-card__content" });
      contentEl.createDiv({
        cls: "reading-history-result-card__title",
        text: this.safeText(book.title) || "タイトル不明",
      });

      const authors = this.safeAuthors(book.authors).join(", ");
      const publisher = this.safeText(book.publisher);
      const publishedDate = this.safeText(book.publishedDate);
      const meta = [authors, publisher, publishedDate].filter(Boolean).join(" / ");

      if (meta) {
        contentEl.createDiv({
          cls: "reading-history-result-card__meta",
          text: meta,
        });
      }

      const isbn = this.safeText(book.isbn);
      if (isbn) {
        contentEl.createDiv({
          cls: "reading-history-result-card__submeta",
          text: `ISBN ${isbn}`,
        });
      }

      itemEl.addEventListener("click", () => {
        this.selectedBook = book;
        this.render();
      });
      itemEl.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          this.selectedBook = book;
          this.render();
        }
      });
    }
  }

  private renderDetail(): void {
    if (!this.detailEl) {
      return;
    }

    this.detailEl.empty();

    if (!this.selectedBook) {
      this.detailEl.createDiv({
        cls: "reading-history-empty-state",
        text: "左の候補一覧から本を選ぶと、ここに詳細が表示されます。",
      });
      return;
    }

    const book = this.selectedBook;
    const heroEl = this.detailEl.createDiv({ cls: "reading-history-detail-card" });

    const coverUrl = this.safeText(book.coverUrl);
    if (coverUrl) {
      const coverEl = heroEl.createEl("img", {
        cls: "reading-history-detail-card__cover",
        attr: {
          src: coverUrl,
          alt: `${this.safeText(book.title) || "book"} cover`,
          loading: "lazy",
        },
      });
      coverEl.addEventListener("error", () => coverEl.addClass("is-hidden"));
    }

    const infoEl = heroEl.createDiv({ cls: "reading-history-detail-card__info" });
    infoEl.createEl("h3", {
      cls: "reading-history-detail-card__title",
      text: this.safeText(book.title) || "タイトル不明",
    });

    const metadataEl = infoEl.createDiv({ cls: "reading-history-metadata" });
    this.appendMetadata(metadataEl, "著者", this.safeAuthors(book.authors).join(", "));
    this.appendMetadata(metadataEl, "出版社", this.safeText(book.publisher));
    this.appendMetadata(metadataEl, "出版日", this.safeText(book.publishedDate));
    this.appendMetadata(metadataEl, "ISBN", this.safeText(book.isbn));
    this.appendMetadata(metadataEl, "取得元", this.safeText(book.source));

    const actionsEl = infoEl.createDiv({ cls: "reading-history-detail-card__actions" });
    const registerButtonEl = actionsEl.createEl("button", {
      cls: "mod-cta",
      text: this.isRegistering ? "登録中..." : "この本を登録",
    });
    registerButtonEl.disabled = this.isRegistering;
    registerButtonEl.addEventListener("click", () => {
      void this.registerSelectedBook();
    });

    const description = this.safeText(book.description);
    if (description) {
      const descriptionSectionEl = this.detailEl.createDiv({ cls: "reading-history-description" });
      descriptionSectionEl.createEl("h4", {
        cls: "reading-history-description__title",
        text: "概要",
      });
      descriptionSectionEl.createEl("p", {
        cls: "reading-history-description__body",
        text: description,
      });
    }
  }

  private async runSearch(): Promise<void> {
    const query = this.query.trim();

    if (!query) {
      new Notice("本のタイトルを入力してください");
      return;
    }

    this.isLoading = true;
    this.message = "検索中です。";
    this.books = [];
    this.selectedBook = null;
    this.render();

    try {
      const books = await this.plugin.searchBooks(query);
      this.books = books;
      this.selectedBook = books[0] ?? null;
      this.message = books.length === 0 ? "該当する本が見つかりませんでした。" : `${books.length}件見つかりました。`;
    } catch (error) {
      console.error("Reading History: search failed", error);
      const message = error instanceof Error ? error.message : String(error);
      this.message = `検索に失敗しました: ${message}`;
      new Notice(this.message, 10000);
    } finally {
      this.isLoading = false;
      this.render();
      this.focusSearch();
    }
  }

  private async registerSelectedBook(): Promise<void> {
    if (!this.selectedBook || this.isRegistering) {
      return;
    }

    this.isRegistering = true;
    this.render();

    try {
      const file = await this.plugin.createBookNote(this.selectedBook);
      await this.app.workspace.getLeaf(true).openFile(file);
      new Notice(`「${this.selectedBook.title}」を登録しました`);
    } catch (error) {
      console.error("Reading History: register failed", error);
      const message = error instanceof Error ? error.message : String(error);
      new Notice(`本ノートの作成に失敗しました: ${message}`, 10000);
    } finally {
      this.isRegistering = false;
      this.render();
    }
  }

  private appendMetadata(parent: HTMLElement, label: string, value: string): void {
    if (!value) {
      return;
    }

    const rowEl = parent.createDiv({ cls: "reading-history-metadata__row" });
    rowEl.createDiv({ cls: "reading-history-metadata__label", text: label });
    rowEl.createDiv({ cls: "reading-history-metadata__value", text: value });
  }

  private buildResultsText(): string {
    if (this.isLoading) {
      return "検索中";
    }

    if (!this.query.trim()) {
      return "未検索";
    }

    return `${this.books.length}件`;
  }

  private safeAuthors(authors: string[] | undefined): string[] {
    if (!Array.isArray(authors)) {
      return [];
    }

    return authors.map((author) => this.safeText(author)).filter(Boolean);
  }

  private safeText(value: string | undefined): string {
    return typeof value === "string" ? value.trim() : "";
  }

  private isImeConfirm(event: KeyboardEvent): boolean {
    return event.isComposing || event.keyCode === 229;
  }
}

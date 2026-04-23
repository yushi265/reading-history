"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => ReadingHistoryPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian7 = require("obsidian");

// src/services/google-books-service.ts
var import_obsidian = require("obsidian");
var SEARCH_RESULT_LIMIT = 30;
var GOOGLE_BOOKS_PAGE_SIZE = 20;
var MAX_RETRY_COUNT = 3;
var INITIAL_RETRY_DELAY_MS = 600;
var GoogleBooksService = class {
  async searchByTitle(title, apiKey = "") {
    const normalizedTitle = title.trim();
    const errors = [];
    try {
      const primaryBooks = await this.fetchBooks(`intitle:${normalizedTitle}`, apiKey);
      if (primaryBooks.length > 0) {
        return this.rankBooks(normalizedTitle, primaryBooks);
      }
    } catch (error) {
      errors.push(this.toErrorMessage(error));
    }
    try {
      const fallbackBooks = await this.fetchBooks(normalizedTitle, apiKey);
      return this.rankBooks(normalizedTitle, fallbackBooks);
    } catch (error) {
      errors.push(this.toErrorMessage(error));
    }
    throw new Error(errors.join(" / "));
  }
  async fetchBooks(queryText, apiKey) {
    var _a;
    const books = [];
    let startIndex = 0;
    let totalItems = Number.POSITIVE_INFINITY;
    while (books.length < SEARCH_RESULT_LIMIT && startIndex < totalItems) {
      const pageSize = Math.min(GOOGLE_BOOKS_PAGE_SIZE, SEARCH_RESULT_LIMIT - books.length);
      const responseText = await this.fetchPage(queryText, pageSize, startIndex, apiKey);
      try {
        const data = JSON.parse(responseText);
        const items = (_a = data.items) != null ? _a : [];
        const normalizedBooks = items.map((item) => this.normalizeBook(item)).filter((book) => book !== null);
        books.push(...normalizedBooks);
        totalItems = typeof data.totalItems === "number" ? data.totalItems : books.length;
        if (items.length === 0) {
          break;
        }
        startIndex += items.length;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`Google Books API response parse failed: ${message}`);
      }
    }
    return books;
  }
  async fetchPage(queryText, pageSize, startIndex, apiKey) {
    const trimmedApiKey = apiKey.trim();
    const params = new URLSearchParams({
      q: queryText,
      maxResults: String(pageSize),
      startIndex: String(startIndex)
    });
    if (trimmedApiKey) {
      params.set("key", trimmedApiKey);
    }
    const url = `https://www.googleapis.com/books/v1/volumes?${params.toString()}`;
    for (let attempt = 0; attempt < MAX_RETRY_COUNT; attempt += 1) {
      try {
        const response = await (0, import_obsidian.requestUrl)({
          url,
          method: "GET",
          headers: {
            Accept: "application/json"
          }
        });
        if (response.status === 429 || response.status === 503) {
          if (attempt === MAX_RETRY_COUNT - 1) {
            throw new Error(this.buildQuotaMessage(response.status, trimmedApiKey));
          }
          await this.wait(INITIAL_RETRY_DELAY_MS * 2 ** attempt);
          continue;
        }
        if (response.status >= 400) {
          throw new Error(`Google Books API error: ${response.status}`);
        }
        return response.text;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (this.isRetryableError(message) && attempt < MAX_RETRY_COUNT - 1) {
          await this.wait(INITIAL_RETRY_DELAY_MS * 2 ** attempt);
          continue;
        }
        throw new Error(`Google Books API request failed: ${message}`);
      }
    }
    throw new Error(this.buildQuotaMessage(429, trimmedApiKey));
  }
  normalizeBook(item) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o;
    const volumeInfo = item.volumeInfo;
    const title = (_a = volumeInfo == null ? void 0 : volumeInfo.title) == null ? void 0 : _a.trim();
    if (!title) {
      return null;
    }
    const isbn = this.pickIsbn((_b = volumeInfo.industryIdentifiers) != null ? _b : []);
    const rawCoverUrl = (_f = (_e = (_c = volumeInfo.imageLinks) == null ? void 0 : _c.thumbnail) != null ? _e : (_d = volumeInfo.imageLinks) == null ? void 0 : _d.smallThumbnail) != null ? _f : "";
    const coverUrl = rawCoverUrl.replace(/^http:\/\//u, "https://");
    return {
      title,
      authors: ((_g = volumeInfo.authors) != null ? _g : []).map((author) => author.trim()).filter(Boolean),
      publisher: (_i = (_h = volumeInfo.publisher) == null ? void 0 : _h.trim()) != null ? _i : "",
      publishedDate: (_k = (_j = volumeInfo.publishedDate) == null ? void 0 : _j.trim()) != null ? _k : "",
      isbn,
      description: (_m = (_l = volumeInfo.description) == null ? void 0 : _l.trim()) != null ? _m : "",
      coverUrl,
      source: "google-books",
      sourceId: (_o = (_n = item.id) == null ? void 0 : _n.trim()) != null ? _o : ""
    };
  }
  pickIsbn(identifiers) {
    var _a, _b, _c, _d;
    const isbn13 = (_a = identifiers.find((identifier) => identifier.type === "ISBN_13")) == null ? void 0 : _a.identifier;
    const isbn10 = (_b = identifiers.find((identifier) => identifier.type === "ISBN_10")) == null ? void 0 : _b.identifier;
    return (_d = (_c = isbn13 == null ? void 0 : isbn13.trim()) != null ? _c : isbn10 == null ? void 0 : isbn10.trim()) != null ? _d : "";
  }
  toErrorMessage(error) {
    return error instanceof Error ? error.message : String(error);
  }
  rankBooks(query, books) {
    const normalizedQuery = this.normalizeForComparison(query);
    const uniqueBooks = /* @__PURE__ */ new Map();
    for (const book of books) {
      const key = book.sourceId || `${book.title}::${book.authors.join(",")}`;
      if (!uniqueBooks.has(key)) {
        uniqueBooks.set(key, book);
      }
    }
    return Array.from(uniqueBooks.values()).sort((left, right) => this.scoreBook(right, normalizedQuery) - this.scoreBook(left, normalizedQuery)).slice(0, SEARCH_RESULT_LIMIT);
  }
  scoreBook(book, normalizedQuery) {
    const normalizedTitle = this.normalizeForComparison(book.title);
    const normalizedAuthors = this.normalizeForComparison(book.authors.join(" "));
    let score = 0;
    if (normalizedTitle === normalizedQuery) {
      score += 1e3;
    }
    if (normalizedTitle.startsWith(normalizedQuery)) {
      score += 500;
    }
    if (normalizedTitle.includes(normalizedQuery)) {
      score += 250;
    }
    if (normalizedAuthors.includes(normalizedQuery)) {
      score += 50;
    }
    if (book.coverUrl) {
      score += 10;
    }
    if (book.isbn) {
      score += 5;
    }
    return score;
  }
  normalizeForComparison(value) {
    return value.toLowerCase().replace(/\s+/gu, "");
  }
  isRetryableError(message) {
    return message.includes("429") || message.includes("503") || message.includes("temporarily unavailable");
  }
  buildQuotaMessage(status, hasApiKey) {
    if (status === 429) {
      return hasApiKey ? "Google Books API \u304C 429 \u3092\u8FD4\u3057\u307E\u3057\u305F\u3002\u3057\u3070\u3089\u304F\u5F85\u3063\u3066\u518D\u8A66\u884C\u3057\u3066\u304F\u3060\u3055\u3044\u3002" : "Google Books API \u304C 429 \u3092\u8FD4\u3057\u307E\u3057\u305F\u3002\u8A2D\u5B9A\u753B\u9762\u306B API \u30AD\u30FC\u3092\u5165\u308C\u308B\u3068\u6539\u5584\u3059\u308B\u3053\u3068\u304C\u3042\u308A\u307E\u3059\u3002";
    }
    if (status === 503) {
      return "Google Books API \u304C\u4E00\u6642\u7684\u306B\u5229\u7528\u3067\u304D\u307E\u305B\u3093\u3002\u5C11\u3057\u5F85\u3063\u3066\u518D\u8A66\u884C\u3057\u3066\u304F\u3060\u3055\u3044\u3002";
    }
    return `Google Books API error: ${status}`;
  }
  wait(ms) {
    return new Promise((resolve) => {
      window.setTimeout(resolve, ms);
    });
  }
};

// src/services/note-generator.ts
var import_obsidian4 = require("obsidian");

// src/services/cover-image-service.ts
var import_obsidian3 = require("obsidian");

// src/services/file-name-service.ts
var import_obsidian2 = require("obsidian");
var FileNameService = class {
  constructor(app) {
    this.app = app;
  }
  async createUniqueMarkdownPath(folderPath, baseName) {
    return this.createUniquePath(folderPath, baseName, "md");
  }
  async createUniquePath(folderPath, baseName, extension) {
    const normalizedFolderPath = (0, import_obsidian2.normalizePath)(folderPath);
    const safeBaseName = this.sanitizeFileName(baseName) || "Untitled Book";
    const normalizedExtension = extension.replace(/^\./u, "") || "bin";
    let candidatePath = (0, import_obsidian2.normalizePath)(`${normalizedFolderPath}/${safeBaseName}.${normalizedExtension}`);
    let counter = 1;
    while (this.app.vault.getAbstractFileByPath(candidatePath)) {
      candidatePath = (0, import_obsidian2.normalizePath)(
        `${normalizedFolderPath}/${safeBaseName} (${counter}).${normalizedExtension}`
      );
      counter += 1;
    }
    return candidatePath;
  }
  sanitizeFileName(fileName) {
    return fileName.replace(/[\\/:*?"<>|]/gu, " ").replace(/\s+/gu, " ").trim();
  }
};

// src/services/cover-image-service.ts
var DEFAULT_COVER_EXTENSION = "jpg";
var CoverImageService = class {
  constructor(app) {
    this.app = app;
    this.fileNameService = new FileNameService(app);
  }
  async saveCoverImage(book, booksFolder) {
    const coverUrl = book.coverUrl.trim();
    if (!coverUrl) {
      return null;
    }
    const response = await (0, import_obsidian3.requestUrl)({
      url: coverUrl,
      method: "GET",
      headers: {
        Accept: "image/*"
      }
    });
    if (response.status >= 400) {
      throw new Error(`Cover image download failed: ${response.status}`);
    }
    const coverFolderPath = (0, import_obsidian3.normalizePath)(`${booksFolder}/_covers`);
    await this.ensureFolder(coverFolderPath);
    const extension = this.detectExtension(coverUrl, response.headers["content-type"]);
    const baseName = [
      this.fileNameService.sanitizeFileName(book.title) || "cover",
      this.fileNameService.sanitizeFileName(book.sourceId) || "image"
    ].filter(Boolean).join(" - ");
    const filePath = await this.fileNameService.createUniquePath(
      coverFolderPath,
      baseName,
      extension
    );
    await this.app.vault.createBinary(filePath, response.arrayBuffer);
    return filePath;
  }
  async ensureFolder(folderPath) {
    const normalizedFolderPath = (0, import_obsidian3.normalizePath)(folderPath);
    const segments = normalizedFolderPath.split("/").filter(Boolean);
    let currentPath = "";
    for (const segment of segments) {
      currentPath = currentPath ? `${currentPath}/${segment}` : segment;
      if (!this.app.vault.getAbstractFileByPath(currentPath)) {
        await this.app.vault.createFolder(currentPath);
      }
    }
  }
  detectExtension(url, contentType) {
    var _a, _b, _c;
    const fromContentType = this.extensionFromContentType(contentType);
    if (fromContentType) {
      return fromContentType;
    }
    const cleanedUrl = (_a = url.split("?")[0]) != null ? _a : url;
    const match = cleanedUrl.match(/\.([a-z0-9]+)$/iu);
    if (!match) {
      return DEFAULT_COVER_EXTENSION;
    }
    const extension = (_c = (_b = match[1]) == null ? void 0 : _b.toLowerCase()) != null ? _c : DEFAULT_COVER_EXTENSION;
    if (["jpg", "jpeg", "png", "webp", "gif"].includes(extension)) {
      return extension;
    }
    return DEFAULT_COVER_EXTENSION;
  }
  extensionFromContentType(contentType) {
    var _a;
    const normalizedType = (_a = contentType == null ? void 0 : contentType.split(";")[0]) == null ? void 0 : _a.trim().toLowerCase();
    switch (normalizedType) {
      case "image/jpeg":
        return "jpg";
      case "image/png":
        return "png";
      case "image/webp":
        return "webp";
      case "image/gif":
        return "gif";
      default:
        return null;
    }
  }
};

// src/services/note-generator.ts
var NoteGenerator = class {
  constructor(app) {
    this.app = app;
    this.fileNameService = new FileNameService(app);
    this.coverImageService = new CoverImageService(app);
  }
  async createBookNote(book, settings) {
    const folderPath = (0, import_obsidian4.normalizePath)(settings.booksFolder.trim() || "Books");
    await this.ensureFolder(folderPath);
    const coverPath = await this.downloadCoverImage(book, folderPath);
    const filePath = await this.fileNameService.createUniqueMarkdownPath(folderPath, book.title);
    const content = this.buildNoteContent(book, settings.defaultStatus, coverPath);
    return this.app.vault.create(filePath, content);
  }
  async ensureFolder(folderPath) {
    const normalizedFolderPath = (0, import_obsidian4.normalizePath)(folderPath);
    if (normalizedFolderPath === "/") {
      return;
    }
    const segments = normalizedFolderPath.split("/").filter(Boolean);
    let currentPath = "";
    for (const segment of segments) {
      currentPath = currentPath ? `${currentPath}/${segment}` : segment;
      if (!this.app.vault.getAbstractFileByPath(currentPath)) {
        await this.app.vault.createFolder(currentPath);
      }
    }
  }
  async downloadCoverImage(book, folderPath) {
    var _a;
    try {
      return (_a = await this.coverImageService.saveCoverImage(book, folderPath)) != null ? _a : "";
    } catch (error) {
      console.warn("Reading History: failed to save cover image", error);
      return "";
    }
  }
  buildNoteContent(book, status, coverPath) {
    const registeredAt = this.formatDate(/* @__PURE__ */ new Date());
    const frontmatter = [
      "---",
      'type: "book"',
      `title: "${this.escapeYaml(book.title)}"`,
      this.renderAuthors(book.authors),
      `publisher: "${this.escapeYaml(book.publisher)}"`,
      `publishedDate: "${this.escapeYaml(book.publishedDate)}"`,
      `isbn: "${this.escapeYaml(book.isbn)}"`,
      `coverUrl: "${this.escapeYaml(book.coverUrl)}"`,
      `coverPath: "${this.escapeYaml(coverPath)}"`,
      `status: "${this.escapeYaml(status)}"`,
      `source: "${this.escapeYaml(book.source)}"`,
      `registeredAt: "${registeredAt}"`,
      "---"
    ].join("\n");
    const lines = [frontmatter, "", `# ${book.title}`, ""];
    if (coverPath) {
      lines.push(`![[${coverPath}]]`, "");
    }
    lines.push("## Summary", "", book.description || "", "", "## Memo", "");
    return lines.join("\n");
  }
  renderAuthors(authors) {
    if (authors.length === 0) {
      return "authors: []";
    }
    const yamlAuthors = authors.map((author) => `  - "${this.escapeYaml(author)}"`).join("\n");
    return `authors:
${yamlAuthors}`;
  }
  escapeYaml(value) {
    return value.replace(/\\/gu, "\\\\").replace(/"/gu, '\\"').replace(/\r?\n/gu, " ").trim();
  }
  formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
};

// src/settings/setting-tab.ts
var import_obsidian5 = require("obsidian");
var ReadingHistorySettingTab = class extends import_obsidian5.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Reading History \u8A2D\u5B9A" });
    new import_obsidian5.Setting(containerEl).setName("\u4FDD\u5B58\u5148\u30D5\u30A9\u30EB\u30C0").setDesc("\u767B\u9332\u3057\u305F\u672C\u30CE\u30FC\u30C8\u3092\u4FDD\u5B58\u3059\u308B\u30D5\u30A9\u30EB\u30C0").addText((text) => {
      text.setPlaceholder("Books").setValue(this.plugin.settings.booksFolder).onChange(async (value) => {
        this.plugin.settings.booksFolder = value.trim() || "Books";
        await this.plugin.saveSettings();
      });
    });
    new import_obsidian5.Setting(containerEl).setName("\u30C7\u30D5\u30A9\u30EB\u30C8\u306E\u72B6\u614B").setDesc("\u65B0\u898F\u767B\u9332\u6642\u306E status \u306B\u4FDD\u5B58\u3059\u308B\u5024").addText((text) => {
      text.setPlaceholder("read").setValue(this.plugin.settings.defaultStatus).onChange(async (value) => {
        this.plugin.settings.defaultStatus = value.trim() || "read";
        await this.plugin.saveSettings();
      });
    });
    new import_obsidian5.Setting(containerEl).setName("Google Books API \u30AD\u30FC").setDesc("429 \u3092\u907F\u3051\u308B\u305F\u3081\u3001Google Books API \u306E\u30AD\u30FC\u3092\u8A2D\u5B9A\u3067\u304D\u307E\u3059").addText((text) => {
      text.setPlaceholder("AIza...").setValue(this.plugin.settings.googleBooksApiKey).onChange(async (value) => {
        this.plugin.settings.googleBooksApiKey = value.trim();
        await this.plugin.saveSettings();
      });
      text.inputEl.type = "password";
    });
  }
};

// src/types/settings.ts
var DEFAULT_SETTINGS = {
  booksFolder: "Books",
  defaultStatus: "read",
  googleBooksApiKey: ""
};

// src/views/search-view.ts
var import_obsidian6 = require("obsidian");
var READING_HISTORY_VIEW_TYPE = "reading-history-search";
var ReadingHistorySearchView = class extends import_obsidian6.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.query = "";
    this.books = [];
    this.selectedBook = null;
    this.isLoading = false;
    this.isRegistering = false;
    this.message = "\u691C\u7D22\u3057\u305F\u3044\u672C\u306E\u30BF\u30A4\u30C8\u30EB\u3092\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044\u3002";
    this.searchInputEl = null;
    this.resultsCountEl = null;
    this.listEl = null;
    this.detailEl = null;
    this.searchButtonEl = null;
  }
  getViewType() {
    return READING_HISTORY_VIEW_TYPE;
  }
  getDisplayText() {
    return "Reading History";
  }
  getIcon() {
    return "book-open";
  }
  async onOpen() {
    this.render();
  }
  async onClose() {
    this.contentEl.empty();
  }
  focusSearch() {
    window.setTimeout(() => {
      var _a, _b;
      (_a = this.searchInputEl) == null ? void 0 : _a.focus();
      (_b = this.searchInputEl) == null ? void 0 : _b.select();
    }, 0);
  }
  async setQuery(query, search = false) {
    this.query = query;
    this.render();
    if (search && query.trim()) {
      await this.runSearch();
    }
  }
  render() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("reading-history-view");
    const headerEl = contentEl.createDiv({ cls: "reading-history-view__header" });
    headerEl.createEl("h2", {
      cls: "reading-history-view__title",
      text: "Reading History"
    });
    headerEl.createEl("p", {
      cls: "reading-history-view__description",
      text: "\u672C\u306E\u30BF\u30A4\u30C8\u30EB\u3067\u691C\u7D22\u3057\u3066\u3001\u8A73\u7D30\u3092\u78BA\u8A8D\u3057\u306A\u304C\u3089\u8AAD\u66F8\u5C65\u6B74\u3068\u3057\u3066\u767B\u9332\u3057\u307E\u3059\u3002"
    });
    const searchBarEl = contentEl.createDiv({ cls: "reading-history-search-bar" });
    this.searchInputEl = searchBarEl.createEl("input", {
      type: "text",
      placeholder: "\u672C\u306E\u30BF\u30A4\u30C8\u30EB\u3092\u5165\u529B"
    });
    this.searchInputEl.value = this.query;
    this.searchButtonEl = searchBarEl.createEl("button", {
      cls: "mod-cta",
      text: this.isLoading ? "\u691C\u7D22\u4E2D..." : "\u691C\u7D22"
    });
    this.searchButtonEl.disabled = this.isLoading;
    this.searchInputEl.addEventListener("input", () => {
      var _a, _b;
      this.query = (_b = (_a = this.searchInputEl) == null ? void 0 : _a.value) != null ? _b : "";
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
      text: "\u5019\u88DC\u4E00\u89A7"
    });
    this.resultsCountEl = resultsHeaderEl.createDiv({
      cls: "reading-history-section-header__meta",
      text: this.buildResultsText()
    });
    this.listEl = resultsPaneEl.createDiv({ cls: "reading-history-results__list" });
    const detailPaneEl = bodyEl.createDiv({ cls: "reading-history-detail" });
    const detailHeaderEl = detailPaneEl.createDiv({ cls: "reading-history-section-header" });
    detailHeaderEl.createEl("h3", {
      cls: "reading-history-section-header__title",
      text: "\u8A73\u7D30"
    });
    detailHeaderEl.createDiv({
      cls: "reading-history-section-header__meta",
      text: this.selectedBook ? "\u9078\u629E\u4E2D" : "\u672A\u9078\u629E"
    });
    this.detailEl = detailPaneEl.createDiv({ cls: "reading-history-detail__body" });
    this.renderResults();
    this.renderDetail();
  }
  renderResults() {
    var _a;
    if (!this.listEl || !this.resultsCountEl) {
      return;
    }
    this.resultsCountEl.setText(this.buildResultsText());
    this.listEl.empty();
    if (this.isLoading) {
      this.listEl.createDiv({
        cls: "reading-history-empty-state",
        text: "Google Books \u304B\u3089\u691C\u7D22\u3057\u3066\u3044\u307E\u3059..."
      });
      return;
    }
    if (!this.query.trim()) {
      this.listEl.createDiv({
        cls: "reading-history-empty-state",
        text: "\u691C\u7D22\u30AD\u30FC\u30EF\u30FC\u30C9\u3092\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044\u3002"
      });
      return;
    }
    if (this.books.length === 0) {
      this.listEl.createDiv({
        cls: "reading-history-empty-state",
        text: this.message
      });
      return;
    }
    for (const book of this.books) {
      const itemEl = this.listEl.createDiv({
        cls: ((_a = this.selectedBook) == null ? void 0 : _a.sourceId) === book.sourceId ? "reading-history-result-card is-active" : "reading-history-result-card"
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
            loading: "lazy"
          }
        });
        imageEl.addEventListener("error", () => imageEl.addClass("is-hidden"));
      } else {
        itemEl.createDiv({
          cls: "reading-history-result-card__cover reading-history-result-card__cover--placeholder",
          text: "No Image"
        });
      }
      const contentEl = itemEl.createDiv({ cls: "reading-history-result-card__content" });
      contentEl.createDiv({
        cls: "reading-history-result-card__title",
        text: this.safeText(book.title) || "\u30BF\u30A4\u30C8\u30EB\u4E0D\u660E"
      });
      const authors = this.safeAuthors(book.authors).join(", ");
      const publisher = this.safeText(book.publisher);
      const publishedDate = this.safeText(book.publishedDate);
      const meta = [authors, publisher, publishedDate].filter(Boolean).join(" / ");
      if (meta) {
        contentEl.createDiv({
          cls: "reading-history-result-card__meta",
          text: meta
        });
      }
      const isbn = this.safeText(book.isbn);
      if (isbn) {
        contentEl.createDiv({
          cls: "reading-history-result-card__submeta",
          text: `ISBN ${isbn}`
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
  renderDetail() {
    if (!this.detailEl) {
      return;
    }
    this.detailEl.empty();
    if (!this.selectedBook) {
      this.detailEl.createDiv({
        cls: "reading-history-empty-state",
        text: "\u5DE6\u306E\u5019\u88DC\u4E00\u89A7\u304B\u3089\u672C\u3092\u9078\u3076\u3068\u3001\u3053\u3053\u306B\u8A73\u7D30\u304C\u8868\u793A\u3055\u308C\u307E\u3059\u3002"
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
          loading: "lazy"
        }
      });
      coverEl.addEventListener("error", () => coverEl.addClass("is-hidden"));
    }
    const infoEl = heroEl.createDiv({ cls: "reading-history-detail-card__info" });
    infoEl.createEl("h3", {
      cls: "reading-history-detail-card__title",
      text: this.safeText(book.title) || "\u30BF\u30A4\u30C8\u30EB\u4E0D\u660E"
    });
    const metadataEl = infoEl.createDiv({ cls: "reading-history-metadata" });
    this.appendMetadata(metadataEl, "\u8457\u8005", this.safeAuthors(book.authors).join(", "));
    this.appendMetadata(metadataEl, "\u51FA\u7248\u793E", this.safeText(book.publisher));
    this.appendMetadata(metadataEl, "\u51FA\u7248\u65E5", this.safeText(book.publishedDate));
    this.appendMetadata(metadataEl, "ISBN", this.safeText(book.isbn));
    this.appendMetadata(metadataEl, "\u53D6\u5F97\u5143", this.safeText(book.source));
    const actionsEl = infoEl.createDiv({ cls: "reading-history-detail-card__actions" });
    const registerButtonEl = actionsEl.createEl("button", {
      cls: "mod-cta",
      text: this.isRegistering ? "\u767B\u9332\u4E2D..." : "\u3053\u306E\u672C\u3092\u767B\u9332"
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
        text: "\u6982\u8981"
      });
      descriptionSectionEl.createEl("p", {
        cls: "reading-history-description__body",
        text: description
      });
    }
  }
  async runSearch() {
    var _a;
    const query = this.query.trim();
    if (!query) {
      new import_obsidian6.Notice("\u672C\u306E\u30BF\u30A4\u30C8\u30EB\u3092\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044");
      return;
    }
    this.isLoading = true;
    this.message = "\u691C\u7D22\u4E2D\u3067\u3059\u3002";
    this.books = [];
    this.selectedBook = null;
    this.render();
    try {
      const books = await this.plugin.searchBooks(query);
      this.books = books;
      this.selectedBook = (_a = books[0]) != null ? _a : null;
      this.message = books.length === 0 ? "\u8A72\u5F53\u3059\u308B\u672C\u304C\u898B\u3064\u304B\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002" : `${books.length}\u4EF6\u898B\u3064\u304B\u308A\u307E\u3057\u305F\u3002`;
    } catch (error) {
      console.error("Reading History: search failed", error);
      const message = error instanceof Error ? error.message : String(error);
      this.message = `\u691C\u7D22\u306B\u5931\u6557\u3057\u307E\u3057\u305F: ${message}`;
      new import_obsidian6.Notice(this.message, 1e4);
    } finally {
      this.isLoading = false;
      this.render();
      this.focusSearch();
    }
  }
  async registerSelectedBook() {
    if (!this.selectedBook || this.isRegistering) {
      return;
    }
    this.isRegistering = true;
    this.render();
    try {
      const file = await this.plugin.createBookNote(this.selectedBook);
      await this.app.workspace.getLeaf(true).openFile(file);
      new import_obsidian6.Notice(`\u300C${this.selectedBook.title}\u300D\u3092\u767B\u9332\u3057\u307E\u3057\u305F`);
    } catch (error) {
      console.error("Reading History: register failed", error);
      const message = error instanceof Error ? error.message : String(error);
      new import_obsidian6.Notice(`\u672C\u30CE\u30FC\u30C8\u306E\u4F5C\u6210\u306B\u5931\u6557\u3057\u307E\u3057\u305F: ${message}`, 1e4);
    } finally {
      this.isRegistering = false;
      this.render();
    }
  }
  appendMetadata(parent, label, value) {
    if (!value) {
      return;
    }
    const rowEl = parent.createDiv({ cls: "reading-history-metadata__row" });
    rowEl.createDiv({ cls: "reading-history-metadata__label", text: label });
    rowEl.createDiv({ cls: "reading-history-metadata__value", text: value });
  }
  buildResultsText() {
    if (this.isLoading) {
      return "\u691C\u7D22\u4E2D";
    }
    if (!this.query.trim()) {
      return "\u672A\u691C\u7D22";
    }
    return `${this.books.length}\u4EF6`;
  }
  safeAuthors(authors) {
    if (!Array.isArray(authors)) {
      return [];
    }
    return authors.map((author) => this.safeText(author)).filter(Boolean);
  }
  safeText(value) {
    return typeof value === "string" ? value.trim() : "";
  }
  isImeConfirm(event) {
    return event.isComposing || event.keyCode === 229;
  }
};

// src/main.ts
var ReadingHistoryPlugin = class extends import_obsidian7.Plugin {
  constructor() {
    super(...arguments);
    this.settings = DEFAULT_SETTINGS;
  }
  async onload() {
    await this.loadSettings();
    this.googleBooksService = new GoogleBooksService();
    this.noteGenerator = new NoteGenerator(this.app);
    this.registerView(
      READING_HISTORY_VIEW_TYPE,
      (leaf) => new ReadingHistorySearchView(leaf, this)
    );
    this.addRibbonIcon("book-open", "Reading History \u3092\u958B\u304F", () => {
      void this.activateSearchView();
    });
    this.addSettingTab(new ReadingHistorySettingTab(this.app, this));
    this.addCommand({
      id: "register-book",
      name: "\u672C\u3092\u767B\u9332",
      callback: async () => {
        await this.activateSearchView();
      }
    });
    this.addCommand({
      id: "open-reading-history",
      name: "Reading History \u3092\u958B\u304F",
      callback: async () => {
        await this.activateSearchView();
      }
    });
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  onunload() {
    this.app.workspace.detachLeavesOfType(READING_HISTORY_VIEW_TYPE);
  }
  async searchBooks(query) {
    return this.googleBooksService.searchByTitle(query, this.settings.googleBooksApiKey);
  }
  async createBookNote(book) {
    return this.noteGenerator.createBookNote(book, this.settings);
  }
  async loadSettings() {
    const loadedData = await this.loadData();
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...loadedData != null ? loadedData : {}
    };
  }
  async activateSearchView(query = "") {
    const leaf = await this.getOrCreateSearchLeaf();
    const view = leaf.view;
    if (view instanceof ReadingHistorySearchView) {
      await view.setQuery(query, false);
      view.focusSearch();
    }
  }
  async getOrCreateSearchLeaf() {
    let leaf = this.app.workspace.getLeavesOfType(READING_HISTORY_VIEW_TYPE)[0];
    if (!leaf) {
      leaf = this.app.workspace.getLeaf(true);
      await leaf.setViewState({
        type: READING_HISTORY_VIEW_TYPE,
        active: true
      });
    }
    await this.app.workspace.revealLeaf(leaf);
    return leaf;
  }
};

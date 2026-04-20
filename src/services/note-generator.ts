import { App, TFile, normalizePath } from "obsidian";

import type { Book } from "../types/book";
import type { ReadingHistoryPluginSettings } from "../types/settings";
import { FileNameService } from "./file-name-service";

export class NoteGenerator {
  private readonly fileNameService: FileNameService;

  constructor(private readonly app: App) {
    this.fileNameService = new FileNameService(app);
  }

  async createBookNote(
    book: Book,
    settings: ReadingHistoryPluginSettings,
  ): Promise<TFile> {
    const folderPath = normalizePath(settings.booksFolder.trim() || "Books");

    await this.ensureFolder(folderPath);

    const filePath = await this.fileNameService.createUniqueMarkdownPath(folderPath, book.title);
    const content = this.buildNoteContent(book, settings.defaultStatus);

    return this.app.vault.create(filePath, content);
  }

  private async ensureFolder(folderPath: string): Promise<void> {
    const normalizedFolderPath = normalizePath(folderPath);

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

  private buildNoteContent(book: Book, status: string): string {
    const registeredAt = this.formatDate(new Date());
    const frontmatter = [
      "---",
      'type: "book"',
      `title: "${this.escapeYaml(book.title)}"`,
      this.renderAuthors(book.authors),
      `publisher: "${this.escapeYaml(book.publisher)}"`,
      `publishedDate: "${this.escapeYaml(book.publishedDate)}"`,
      `isbn: "${this.escapeYaml(book.isbn)}"`,
      `coverUrl: "${this.escapeYaml(book.coverUrl)}"`,
      `status: "${this.escapeYaml(status)}"`,
      `source: "${this.escapeYaml(book.source)}"`,
      `registeredAt: "${registeredAt}"`,
      "---",
    ].join("\n");

    const lines: string[] = [frontmatter, "", `# ${book.title}`, ""];

    if (book.coverUrl) {
      lines.push(`![Cover](${book.coverUrl})`, "");
    }

    lines.push("## Summary", "", book.description || "", "", "## Memo", "");

    return lines.join("\n");
  }

  private renderAuthors(authors: string[]): string {
    if (authors.length === 0) {
      return "authors: []";
    }

    const yamlAuthors = authors.map((author) => `  - "${this.escapeYaml(author)}"`).join("\n");

    return `authors:\n${yamlAuthors}`;
  }

  private escapeYaml(value: string): string {
    return value.replace(/\\/gu, "\\\\").replace(/"/gu, '\\"').replace(/\r?\n/gu, " ").trim();
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }
}

import { App, normalizePath, requestUrl } from "obsidian";

import type { Book } from "../types/book";
import { FileNameService } from "./file-name-service";

const DEFAULT_COVER_EXTENSION = "jpg";

export class CoverImageService {
  private readonly fileNameService: FileNameService;

  constructor(private readonly app: App) {
    this.fileNameService = new FileNameService(app);
  }

  async saveCoverImage(book: Book, booksFolder: string): Promise<string | null> {
    const coverUrl = book.coverUrl.trim();
    if (!coverUrl) {
      return null;
    }

    const response = await requestUrl({
      url: coverUrl,
      method: "GET",
      headers: {
        Accept: "image/*",
      },
    });

    if (response.status >= 400) {
      throw new Error(`Cover image download failed: ${response.status}`);
    }

    const coverFolderPath = normalizePath(`${booksFolder}/_covers`);
    await this.ensureFolder(coverFolderPath);

    const extension = this.detectExtension(coverUrl, response.headers["content-type"]);
    const baseName = [
      this.fileNameService.sanitizeFileName(book.title) || "cover",
      this.fileNameService.sanitizeFileName(book.sourceId) || "image",
    ]
      .filter(Boolean)
      .join(" - ");

    const filePath = await this.fileNameService.createUniquePath(
      coverFolderPath,
      baseName,
      extension,
    );

    await this.app.vault.createBinary(filePath, response.arrayBuffer);
    return filePath;
  }

  private async ensureFolder(folderPath: string): Promise<void> {
    const normalizedFolderPath = normalizePath(folderPath);
    const segments = normalizedFolderPath.split("/").filter(Boolean);
    let currentPath = "";

    for (const segment of segments) {
      currentPath = currentPath ? `${currentPath}/${segment}` : segment;
      if (!this.app.vault.getAbstractFileByPath(currentPath)) {
        await this.app.vault.createFolder(currentPath);
      }
    }
  }

  private detectExtension(url: string, contentType?: string): string {
    const fromContentType = this.extensionFromContentType(contentType);
    if (fromContentType) {
      return fromContentType;
    }

    const cleanedUrl = url.split("?")[0] ?? url;
    const match = cleanedUrl.match(/\.([a-z0-9]+)$/iu);
    if (!match) {
      return DEFAULT_COVER_EXTENSION;
    }

    const extension = match[1]?.toLowerCase() ?? DEFAULT_COVER_EXTENSION;
    if (["jpg", "jpeg", "png", "webp", "gif"].includes(extension)) {
      return extension;
    }

    return DEFAULT_COVER_EXTENSION;
  }

  private extensionFromContentType(contentType?: string): string | null {
    const normalizedType = contentType?.split(";")[0]?.trim().toLowerCase();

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
}

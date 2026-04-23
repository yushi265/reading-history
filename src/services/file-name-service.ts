import { App, normalizePath } from "obsidian";

export class FileNameService {
  constructor(private readonly app: App) {}

  async createUniqueMarkdownPath(folderPath: string, baseName: string): Promise<string> {
    return this.createUniquePath(folderPath, baseName, "md");
  }

  async createUniquePath(folderPath: string, baseName: string, extension: string): Promise<string> {
    const normalizedFolderPath = normalizePath(folderPath);
    const safeBaseName = this.sanitizeFileName(baseName) || "Untitled Book";
    const normalizedExtension = extension.replace(/^\./u, "") || "bin";

    let candidatePath = normalizePath(`${normalizedFolderPath}/${safeBaseName}.${normalizedExtension}`);
    let counter = 1;

    while (this.app.vault.getAbstractFileByPath(candidatePath)) {
      candidatePath = normalizePath(
        `${normalizedFolderPath}/${safeBaseName} (${counter}).${normalizedExtension}`,
      );
      counter += 1;
    }

    return candidatePath;
  }

  sanitizeFileName(fileName: string): string {
    return fileName.replace(/[\\/:*?"<>|]/gu, " ").replace(/\s+/gu, " ").trim();
  }
}

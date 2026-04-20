import { App, normalizePath } from "obsidian";

export class FileNameService {
  constructor(private readonly app: App) {}

  async createUniqueMarkdownPath(folderPath: string, baseName: string): Promise<string> {
    const normalizedFolderPath = normalizePath(folderPath);
    const safeBaseName = this.sanitizeFileName(baseName) || "Untitled Book";

    let candidatePath = normalizePath(`${normalizedFolderPath}/${safeBaseName}.md`);
    let counter = 1;

    while (this.app.vault.getAbstractFileByPath(candidatePath)) {
      candidatePath = normalizePath(`${normalizedFolderPath}/${safeBaseName} (${counter}).md`);
      counter += 1;
    }

    return candidatePath;
  }

  private sanitizeFileName(fileName: string): string {
    return fileName.replace(/[\\/:*?"<>|]/gu, " ").replace(/\s+/gu, " ").trim();
  }
}

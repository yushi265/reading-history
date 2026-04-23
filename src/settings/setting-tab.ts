import { App, PluginSettingTab, Setting } from "obsidian";

import type ReadingHistoryPlugin from "../main";

export class ReadingHistorySettingTab extends PluginSettingTab {
  constructor(app: App, private readonly plugin: ReadingHistoryPlugin) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;

    containerEl.empty();
    containerEl.createEl("h2", { text: "Reading History 設定" });

    new Setting(containerEl)
      .setName("保存先フォルダ")
      .setDesc("登録した本ノートを保存するフォルダ")
      .addText((text) => {
        text
          .setPlaceholder("Books")
          .setValue(this.plugin.settings.booksFolder)
          .onChange(async (value) => {
            this.plugin.settings.booksFolder = value.trim() || "Books";
            await this.plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName("デフォルトの状態")
      .setDesc("新規登録時の status に保存する値")
      .addText((text) => {
        text
          .setPlaceholder("read")
          .setValue(this.plugin.settings.defaultStatus)
          .onChange(async (value) => {
            this.plugin.settings.defaultStatus = value.trim() || "read";
            await this.plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName("Google Books API キー")
      .setDesc("429 を避けるため、Google Books API のキーを設定できます")
      .addText((text) => {
        text
          .setPlaceholder("AIza...")
          .setValue(this.plugin.settings.googleBooksApiKey)
          .onChange(async (value) => {
            this.plugin.settings.googleBooksApiKey = value.trim();
            await this.plugin.saveSettings();
          });
        text.inputEl.type = "password";
      });
  }
}

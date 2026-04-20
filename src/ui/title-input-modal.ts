import { App, Modal, Notice } from "obsidian";

export class TitleInputModal extends Modal {
  private resolver: ((value: string | null) => void) | null = null;
  private isSettled = false;

  constructor(app: App, private readonly initialValue = "") {
    super(app);
  }

  openAndGetValue(): Promise<string | null> {
    return new Promise((resolve) => {
      this.resolver = resolve;
      this.open();
    });
  }

  onOpen(): void {
    const { contentEl } = this;

    contentEl.empty();
    contentEl.addClass("reading-history-modal");
    contentEl.createEl("h2", { text: "登録したい本のタイトルを入力" });

    const descriptionEl = contentEl.createEl("p", {
      text: "タイトルを入力すると Google Books から候補を検索します。",
    });
    descriptionEl.addClass("setting-item-description");

    const inputEl = contentEl.createEl("input", {
      type: "text",
      placeholder: "例: 人間失格",
    });
    inputEl.value = this.initialValue;

    const submit = () => {
      const title = inputEl.value.trim();
      if (!title) {
        new Notice("本のタイトルを入力してください");
        return;
      }

      this.finish(title);
    };

    const buttonsEl = contentEl.createDiv({ cls: "reading-history-modal__buttons" });
    const cancelButton = buttonsEl.createEl("button", { text: "キャンセル" });
    const submitButton = buttonsEl.createEl("button", { text: "検索" });
    submitButton.addClass("mod-cta");

    cancelButton.addEventListener("click", () => this.finish(null));
    submitButton.addEventListener("click", submit);
    inputEl.addEventListener("keydown", (event) => {
      if (this.isImeConfirm(event)) {
        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        submit();
      }

      if (event.key === "Escape") {
        event.preventDefault();
        this.finish(null);
      }
    });

    window.setTimeout(() => {
      inputEl.focus();
      inputEl.select();
    }, 0);
  }

  onClose(): void {
    this.contentEl.empty();

    if (!this.isSettled) {
      this.finish(null);
    }
  }

  private finish(value: string | null): void {
    if (this.isSettled) {
      return;
    }

    this.isSettled = true;
    this.close();
    this.resolver?.(value);
  }

  private isImeConfirm(event: KeyboardEvent): boolean {
    return event.isComposing || event.keyCode === 229;
  }
}

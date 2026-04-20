# Reading History

Obsidian で読んだ本をタイトルから検索して登録するプラグインです。  
Google Books API を使って書誌情報を取得し、`Books/` 配下に Markdown ノートを生成します。

## 現在の実装範囲

- コマンドパレットから `本を登録` を実行
- 本のタイトル入力
- Google Books API で候補検索
- 候補から1冊選択
- frontmatter 付きの読書履歴ノートを自動生成
- `Books/` フォルダへ保存

## 生成されるノート例

```yaml
---
type: book
title: "人間失格"
authors:
  - "太宰治"
publisher: "新潮社"
publishedDate: "2004-01"
isbn: "9784101006065"
coverUrl: "https://example.com/cover.jpg"
status: "read"
source: "google-books"
registeredAt: "2026-04-20"
---
```

## 開発

1. `npm install`
2. `npm run dev`
3. 生成された `main.js` `manifest.json` `styles.css` を Vault の `.obsidian/plugins/reading-history/` に配置

## Bases での利用想定

- 対象フォルダ: `Books`
- 推奨フィルタ: `type == "book"`
- 推奨カラム: `title`, `authors`, `publisher`, `publishedDate`, `status`, `registeredAt`

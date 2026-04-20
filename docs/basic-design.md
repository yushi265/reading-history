# 読書履歴 Obsidian プラグイン 基本設計書

## 1. 文書情報

- 文書名: 読書履歴 Obsidian プラグイン 基本設計書
- 作成日: 2026-04-20
- 対象要件: [requirements.md](/Users/shiina/src/github.com/yushi265/reading-history/docs/requirements.md)
- 対象システム: Obsidian 用読書履歴管理プラグイン

## 2. 設計方針

本プラグインは、ユーザーが本のタイトルを入力すると外部APIで候補を検索し、選択された書籍情報を Markdown ノートとして Vault に保存する。  
保存データは Obsidian の通常ノートとして扱え、かつ Obsidian Bases で一覧表示できることを重視する。

初版では以下の方針を採用する。

- データ保存形式は `1冊 = 1Markdown ノート`
- 書誌情報は YAML frontmatter に格納する
- カバー画像は初版では URL 参照とする
- 外部APIは抽象化したサービス層経由で呼び出す
- UI は Obsidian 標準のコマンド、モーダル、サジェスト機構を中心に構成する

## 3. システム構成

### 3.1 全体構成

プラグインは以下の責務で構成する。

1. コマンド受付
2. ユーザー入力 UI
3. 書誌情報検索
4. 検索結果選択
5. 書籍ノート生成
6. 設定管理

### 3.2 想定ディレクトリ構成

```text
src/
  main.ts
  types/
    book.ts
    settings.ts
  ui/
    title-input-modal.ts
    book-suggestion-modal.ts
  services/
    book-search-service.ts
    google-books-service.ts
    note-generator.ts
    file-name-service.ts
  settings/
    setting-tab.ts
  utils/
    date.ts
    yaml.ts
```

ファイル名は実装時に調整可能だが、責務の分離はこの方針に従う。

## 4. 機能設計

### 4.1 本登録機能

#### 4.1.1 概要

ユーザーがコマンドパレットから登録処理を開始し、タイトル入力からノート生成までを一連で行う。

#### 4.1.2 起動方法

- コマンド名: `本を登録`
- 実行主体: Obsidian コマンドパレット

#### 4.1.3 基本フロー

1. ユーザーが `本を登録` コマンドを実行する
2. タイトル入力モーダルを表示する
3. 入力タイトルで書誌情報検索を行う
4. 候補選択モーダルを表示する
5. ユーザーが候補を1件選択する
6. Markdown ノートを生成する
7. 生成したノートを開く
8. 完了通知を表示する

### 4.2 タイトル入力機能

#### 4.2.1 入力仕様

- 入力項目: 本のタイトル
- 必須入力: はい
- 入力形式: 1行テキスト

#### 4.2.2 バリデーション

- 空文字は不可
- 前後空白はトリムする
- 極端に短い入力は警告対象とするが、初版では検索可能とする

### 4.3 書誌情報検索機能

#### 4.3.1 概要

タイトル文字列を元に外部APIへ検索リクエストを送信し、候補一覧を返す。

#### 4.3.2 API 方針

初版では `Google Books API` を第一候補として設計する。

採用理由:

- タイトル検索が容易
- カバー画像URLを取得しやすい
- 著者、出版社、出版日、説明文など必要項目をまとめて扱いやすい

将来的に日本語書籍対応を強化したい場合は、`openBD` などを追加実装し、サービス層で切り替え可能な構造とする。

#### 4.3.3 検索結果件数

- 初版の取得件数は最大10件程度を想定する
- UI 上で識別しやすい件数に制限する

#### 4.3.4 取得項目

- title
- authors
- publisher
- publishedDate
- isbn
- description
- coverUrl
- sourceId
- source

### 4.4 候補選択機能

#### 4.4.1 表示項目

候補一覧には最低限以下を表示する。

- タイトル
- 著者
- 出版社
- 出版日

#### 4.4.2 UI 方針

- Obsidian の `SuggestModal` 相当の UI を利用する
- キーボード選択を優先しつつ、クリック操作にも対応する

### 4.5 ノート生成機能

#### 4.5.1 保存先

- 初期保存先: `Books/`
- 保存先フォルダが存在しない場合は自動生成する

#### 4.5.2 ファイル命名規則

初版では以下の優先順位でファイル名を決定する。

1. `書名.md`
2. 同名ファイルが存在する場合は `書名 (1).md`
3. 以降は連番で重複回避する

将来的に `書名 - 著者名.md` 形式を選べるよう拡張可能な構造にする。

#### 4.5.3 生成内容

ノートは frontmatter と本文テンプレートで構成する。

frontmatter:

```yaml
type: book
title: ""
authors: []
publisher: ""
publishedDate: ""
isbn: ""
coverUrl: ""
status: read
source: ""
registeredAt: ""
```

本文テンプレート:

```md
# {{title}}

## Summary

{{description}}

## Memo
```

説明文が空の場合、`Summary` セクションは空文字で生成する。

### 4.6 Bases 表示対応

#### 4.6.1 対応方針

Obsidian Bases から扱いやすいよう、検索・一覧化に必要な項目は frontmatter に正規化して保存する。

#### 4.6.2 想定フィルタ条件

- `type = "book"`
- 保存場所: `Books/` フォルダ配下

#### 4.6.3 想定表示項目

- title
- authors
- publisher
- publishedDate
- status
- registeredAt

## 5. 画面設計

### 5.1 画面一覧

本プラグインでは独立した画面は持たず、以下の UI コンポーネントで構成する。

1. タイトル入力モーダル
2. 書籍候補選択モーダル
3. 設定タブ
4. 通知メッセージ

### 5.2 タイトル入力モーダル

#### 5.2.1 目的

登録対象の本タイトルをユーザーに入力させる。

#### 5.2.2 項目

- テキスト入力欄
- 実行ボタンまたは Enter 実行
- キャンセル操作

### 5.3 書籍候補選択モーダル

#### 5.3.1 目的

検索結果から登録対象の本を1件選ばせる。

#### 5.3.2 表示内容

- タイトル
- 著者
- 出版社
- 出版日
- 可能であればカバー画像サムネイル

### 5.4 設定タブ

#### 5.4.1 初版対象

初版では最低限以下を設定可能とする余地を設ける。

- 保存先フォルダ
- デフォルトの読書状態

実装スコープ上、設定 UI は後回しにしてもよいが、設定データ構造は初版から持つ。

## 6. データ設計

### 6.1 ドメインモデル

#### 6.1.1 Book

```ts
type Book = {
  title: string;
  authors: string[];
  publisher: string;
  publishedDate: string;
  isbn: string;
  description: string;
  coverUrl: string;
  source: string;
  sourceId: string;
};
```

#### 6.1.2 PluginSettings

```ts
type PluginSettings = {
  booksFolder: string;
  defaultStatus: string;
};
```

### 6.2 frontmatter 設計

保存時の frontmatter は以下の形式とする。

```yaml
type: book
title: "人間失格"
authors:
  - "太宰治"
publisher: "新潮社"
publishedDate: "2004-01"
isbn: "9784101006065"
coverUrl: "https://..."
status: "read"
source: "google-books"
registeredAt: "2026-04-20"
```

### 6.3 本文設計

本文は人間が追記しやすい構成を優先する。

```md
# 人間失格

## Summary

作品説明または API から取得した概要

## Memo
```

## 7. モジュール設計

### 7.1 main.ts

責務:

- プラグインのライフサイクル管理
- コマンド登録
- 設定読み込み
- 各サービスの初期化

### 7.2 title-input-modal.ts

責務:

- タイトル入力 UI
- 入力値の受け取り

### 7.3 book-suggestion-modal.ts

責務:

- 候補一覧表示
- ユーザー選択結果の返却

### 7.4 book-search-service.ts

責務:

- 書籍検索インターフェースの提供
- 呼び出し元に依存しない検索窓口の提供

想定インターフェース:

```ts
interface BookSearchService {
  searchByTitle(title: string): Promise<Book[]>;
}
```

### 7.5 google-books-service.ts

責務:

- Google Books API へのアクセス
- API レスポンスの正規化

### 7.6 note-generator.ts

責務:

- frontmatter と本文の組み立て
- 保存先フォルダ生成
- Markdown ファイル生成

### 7.7 file-name-service.ts

責務:

- 安全なファイル名生成
- 重複回避処理

### 7.8 setting-tab.ts

責務:

- Obsidian 設定タブの描画
- 設定値の保存

## 8. 処理フロー設計

### 8.1 正常系フロー

```text
ユーザー
  ↓
コマンド実行
  ↓
タイトル入力モーダル表示
  ↓
タイトル入力
  ↓
書籍検索サービス呼び出し
  ↓
候補一覧取得
  ↓
候補選択モーダル表示
  ↓
1件選択
  ↓
ノート生成サービス呼び出し
  ↓
Books/ 配下へノート保存
  ↓
ノートを開く
  ↓
完了通知
```

### 8.2 異常系フロー

#### 8.2.1 タイトル未入力

- 検索処理を行わない
- 通知メッセージで入力を促す

#### 8.2.2 検索結果なし

- 候補選択画面へ遷移しない
- 「候補が見つかりませんでした」を通知する

#### 8.2.3 API エラー

- エラー内容をログに出力する
- ユーザーには簡潔な失敗通知を表示する

#### 8.2.4 ファイル生成失敗

- ノート作成を中断する
- 通知で失敗を知らせる

## 9. 外部インターフェース設計

### 9.1 Obsidian API 利用箇所

- `Plugin`: プラグイン本体
- `addCommand`: コマンド登録
- `Modal` または `SuggestModal`: UI 表示
- `Notice`: 通知表示
- `Vault`: ノート作成、フォルダ作成
- `Workspace`: 生成ノートを開く
- `PluginSettingTab`: 設定画面

### 9.2 外部API インターフェース

#### 9.2.1 Google Books API

検索パラメータ例:

```text
https://www.googleapis.com/books/v1/volumes?q=intitle:人間失格&maxResults=10
```

利用項目:

- `volumeInfo.title`
- `volumeInfo.authors`
- `volumeInfo.publisher`
- `volumeInfo.publishedDate`
- `volumeInfo.description`
- `volumeInfo.imageLinks.thumbnail`
- `volumeInfo.industryIdentifiers`

ISBN は `industryIdentifiers` から ISBN_13 を優先して抽出する。

## 10. 設定設計

### 10.1 設定項目

| 項目名 | 型 | 初期値 | 説明 |
| --- | --- | --- | --- |
| booksFolder | string | `Books` | 書籍ノートの保存先フォルダ |
| defaultStatus | string | `read` | 新規登録時の状態 |

### 10.2 設定保存

- Obsidian プラグイン標準の保存機構を利用する
- 未設定時は初期値で補完する

## 11. エラーハンドリング設計

### 11.1 基本方針

- ユーザー向けには簡潔な日本語メッセージを表示する
- 詳細なエラー情報は開発者向けにコンソールへ出力する
- 異常時でも Vault 内既存データを破壊しない

### 11.2 代表メッセージ

- タイトル未入力: `本のタイトルを入力してください`
- 候補なし: `該当する本が見つかりませんでした`
- API失敗: `書籍情報の取得に失敗しました`
- 保存失敗: `本ノートの作成に失敗しました`

## 12. 非機能設計

### 12.1 保守性

- API 依存をサービス層へ閉じ込める
- UI とデータ処理を分離する
- ドメインモデルを明示して拡張しやすくする

### 12.2 拡張性

以下の追加に耐えられる構造とする。

- 外部APIの差し替え、追加
- 読了日、評価、タグの追加
- 表紙画像のローカル保存
- テンプレートカスタマイズ

### 12.3 可搬性

- 保存データは Markdown と frontmatter のみとし、プラグイン非依存でも参照できる形式にする

## 13. Bases 利用想定

### 13.1 推奨条件

- 対象フォルダ: `Books`
- フィルタ: `type == "book"`

### 13.2 推奨カラム

- `title`
- `authors`
- `publisher`
- `publishedDate`
- `status`
- `registeredAt`

## 14. 実装優先順位

### 14.1 Phase 1

- プラグインひな形作成
- コマンド登録
- タイトル入力モーダル

### 14.2 Phase 2

- Google Books API 連携
- 候補選択モーダル

### 14.3 Phase 3

- ノート生成
- frontmatter 保存
- 生成ノート自動オープン

### 14.4 Phase 4

- 設定タブ
- エラーハンドリング改善
- Bases 用ドキュメント整備

## 15. 残課題

- Google Books API 単独で日本語書籍カバー画像の取得精度が十分か確認が必要
- `openBD` 追加時の統合方針は詳細設計で詰める
- 説明文の長さ制御や Markdown エスケープ方針は実装時に詳細化する


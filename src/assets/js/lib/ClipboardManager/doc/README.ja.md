# ClipboardManager

**Last Updated**: 2026-08-08

システムクリップボードの読み書きを行うためのユーティリティです。MIMEタイプの許可リストとデータサイズの上限にもとづいて、クリップボードへの入出力を検証します。

## 概要

`ClipboardManager` は `navigator.clipboard`（Async Clipboard API）を利用してテキストおよび任意のMIMEタイプのデータを読み書きするシングルトンクラスです。`ClipboardManagerClass` のインスタンスを `ClipboardManager` という名前でエクスポートしており、インポートしたモジュール間で同一のインスタンスを共有します。

最大データサイズ・許可MIMEタイプ一覧・MIMEタイプの形式検証関数の3つを設定として保持し、`write()` と `read()` はこれらの設定を超えるデータ、または許可リストにないMIMEタイプを拒否します。MIMEタイプの形式検証ロジックは外部から差し替え可能な部品として設計されており、`apply()` の `validator.mode` オプションで選択します。`"strict"`（デフォルト）と `"format-only"` はビルトインの2実装を切り替え、`"custom"` は `MimeTypeValidator` 型（`(mimeType: string) => boolean`）を満たす任意の関数を受け付けます。

`ClipboardManagerClass` の公開メソッドに対する引数・オプションの検証処理はすべて、`this` の状態を一切読まない純粋関数として `argument-validation.ts` に切り出されています。`index.ts` 本体は状態の保持と処理の橋渡しのみを担います。詳細は [index.ja.md](./index.ja.md) の「設計思想」を参照してください。

このドキュメントはプロジェクト全体の概要と、配下の各ドキュメントへの索引を兼ねています。個々のファイルの動作仕様は「ドキュメント一覧」を参照してください。

## 動作要件

Async Clipboard API（`navigator.clipboard`）に依存します。

- `navigator.clipboard` を実装しているブラウザ環境
- HTTPS等のセキュアコンテキスト（Clipboard APIの利用要件）
- 多くの操作にユーザー操作（クリック等のトランジェント・アクティベーション）が必要

ブラウザ・バージョンごとの対応状況は変動するため、対応表は [MDN Clipboard API](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API) および [caniuse](https://caniuse.com/async-clipboard) で確認してください。

## 主な機能

- **サイズ制限:** クリップボードに読み書きするデータのサイズに上限を設け、上限を超えるデータを拒否します。
- **MIMEタイプの許可リスト:** 読み書き可能なMIMEタイプを、あらかじめ登録された一覧に限定します。
- **MIMEタイプ形式検証の差し替え:** `apply()` の `validator` オプション（`{ mode, validator? }`）で、`strictMimeTypeValidator` ・`formatOnlyMimeTypeValidator` ・`MimeTypeValidator` 型を満たす `"custom"` 関数のいずれかを選択できます。ビルトインの2実装はいずれもこの方法で到達可能です。
- **設定の部分更新と一括リセット:** `apply()` は省略したプロパティを現在の値のまま維持して更新し、`reset()` はビルトインのデフォルト設定へ一括で戻します。
- **検証ロジックのクラスからの分離:** 引数・オプションの検証はすべて、`argument-validation.ts` 内の単一クラス `ArgumentValidator` の `static` メソッドとして実装されており、`ClipboardManagerClass` のインスタンス状態から独立しています — `ArgumentValidator` はインスタンス化されません。

## 基本的な使い方

以下に、基本的な使い方を示します。

### ディレクトリ構成とインポート関係

```text
ClipboardManager/
├── index.ts                     ClipboardManager - クラス本体、ApplyOptions（状態の保持と処理の橋渡しのみ）
├── argument-validation.ts       ArgumentValidator - 引数・オプションの検証ロジック一式をまとめた静的クラス
├── types.ts                     型定義 - MimeTypeValidator型、MimeTypeValidatorMode型
├── validator/
│   ├── mimetype-format-only.ts  構文チェックのみの簡易なMIMEタイプ形式検証（mode: "format-only"）
│   └── mimetype-strict.ts       標準のMIMEタイプ形式検証（RFC 6838構文 + IANAトップレベルタイプ照合）（mode: "strict"）
└── doc/
    ├── README.md                概要 + ドキュメント索引
    ├── README.ja.md
    ├── index.md                 index.ts の動作仕様ドキュメント
    ├── index.ja.md
    ├── MimeTypeValidator.md     MimeTypeValidator の動作仕様ドキュメント
    └── MimeTypeValidator.ja.md
```

- `index.ts` は `./validator/mimetype-strict` から `strictMimeTypeValidator` を、`./validator/mimetype-format-only` から `formatOnlyMimeTypeValidator` をそれぞれインポートします（`apply()` の `validator.mode` が呼び出し時にどちらを使うかを選択します）ほか、`./argument-validation` から `ArgumentValidator` クラスと `ValidatorOption` 型をインポートします。
- `argument-validation.ts` は `./types` から `MimeTypeValidator` 型・`MimeTypeValidatorMode` 型をインポートします。`ArgumentValidator` のメンバーはすべて `static` なメソッド・プロパティであり、コンストラクタはprivateで、インスタンス化されることはありません。いずれもインスタンス状態を読みません — 各メソッドが必要とする状態（サイズ上限・許可MIMEタイプ一覧・現在のvalidator mode・`TextEncoder` 等）は、呼び出し元の `index.ts` が引数として渡します。
- `validator/mimetype-format-only.ts` と `validator/mimetype-strict.ts` は、いずれも `../types` から `MimeTypeValidator` 型をインポートします。

### サンプルコード

```typescript
import { ClipboardManager } from './index';

// テキストをクリップボードへ書き込む
await ClipboardManager.writeText('Hello, World!');

// クリップボードのテキストを読み込む
const text = await ClipboardManager.readText();
console.log(text);
```

## ドキュメント一覧

- **動作仕様**
	- [index.ja.md](./index.ja.md): `index.ts`（`ClipboardManagerClass` 本体）の動作仕様。`apply()` ・`reset()` ・`read()` ・`readText()` ・`write()` ・`writeText()` ・`clear()` のAPIリファレンス、サイズ検証・MIMEタイプ検証の仕様、エラーハンドリング、実行コンテキストについて。
	- [MimeTypeValidator.ja.md](./MimeTypeValidator.ja.md): `MimeTypeValidator` 型として実装すべき動作仕様。カスタムのMIMEタイプ検証関数を自作・差し替える場合、およびビルトインの2実装（`strictMimeTypeValidator` ・`formatOnlyMimeTypeValidator`）の仕様について。

## 依存関係

- **内部依存:**
	- `./argument-validation`: `ArgumentValidator` — 引数・オプションの検証ロジック一式（静的メソッド）
	- `./types`: `MimeTypeValidator` 型、`MimeTypeValidatorMode` 型
	- `./validator/mimetype-strict`: 標準のMIMEタイプ形式検証（`strictMimeTypeValidator`）。デフォルト（`mode: "strict"`）で使用
	- `./validator/mimetype-format-only`: 構文チェックのみのMIMEタイプ形式検証（`formatOnlyMimeTypeValidator`）。`validator: { mode: "format-only" }` で選択
- **外部依存:** なし（ビルトインの2実装とも依存ライブラリを必要としません）

## 参照

- [Clipboard API - MDN](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API)
- [Async Clipboard API compatibility - caniuse](https://caniuse.com/async-clipboard)

## ライセンス

このプロジェクトは [MIT License](../../../../../../LICENSE.md) の下で公開されています。

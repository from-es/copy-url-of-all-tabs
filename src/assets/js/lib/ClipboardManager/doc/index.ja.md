# ClipboardManager (index.ts)

**Last Updated**: 2026-08-08

`index.ts` が実装する `ClipboardManagerClass`（シングルトンとして `ClipboardManager` の名前でエクスポート）の動作仕様ドキュメントです。

## 概要

`ClipboardManagerClass` は `navigator.clipboard`（Async Clipboard API）を利用してテキストおよび任意のMIMEタイプのデータを読み書きするクラスです。最大データサイズ・許可MIMEタイプ一覧・MIMEタイプの形式検証関数（`MimeTypeValidator` 型を満たす関数、詳細は [MimeTypeValidator.ja.md](./MimeTypeValidator.ja.md) を参照してください）の3つを設定として保持し、`write()` と `read()` はこれらの設定を超えるデータ、または許可リストにないMIMEタイプを拒否します。

インスタンスは常にビルトインのデフォルト設定で生成されます。プロジェクト固有の設定は `apply()` メソッド経由で後から変更します。

## 主な機能

- **サイズ制限:** `write()` ・`writeText()` ・`read()` は、データサイズが上限（デフォルト: 10240 KB）を超える場合に拒否します。
- **MIMEタイプの許可リスト:** `write()` ・`read()` は、MIMEタイプが許可リストに含まれない場合に拒否します。
- **validatorの選択:** `apply()` の `validator` オプションは `{ mode: "strict" | "format-only" | "custom", validator? }` の形をとります。ビルトインの2実装はいずれも `mode` から到達可能であり、`"custom"` は `MimeTypeValidator` 型を満たす任意の関数を受け付けます。
- **設定の部分更新:** `apply()` は省略したプロパティを現在の値のまま維持し、指定したプロパティのみを更新します。`validator` オブジェクト自体は渡されたが `mode` が省略された場合も、現在の `mode` を維持します。
- **設定の一括リセット:** `reset()` で、最大データサイズ・許可MIMEタイプ・validator（mode `"strict"`）をまとめてビルトインのデフォルト設定に戻します。
- **validatorのセルフテスト:** `validator.mode` が解決した関数を、採用前に固定のテストケース集合（`ArgumentValidator.VALIDATOR_SELF_TEST_CASES`）に対して実行し、期待通りの値を返すことを確認します。
- **エラーハンドリング:** 例外発生時、`console.error` に出力し、各メソッドは `false` を返します。

## 設計思想

MIMEタイプの形式検証ロジックは `MimeTypeValidator` 型として抽象化され、`index.ts` はインポート済みの2つのビルトイン実装以外の具体的な実装を知りません。`apply()` の `validator` オプションは関数を直接受け取るのではなく、モードで実装を選択します — `mode: "strict"`（デフォルト）は `strictMimeTypeValidator`、`mode: "format-only"` は `formatOnlyMimeTypeValidator`、`mode: "custom"` は `validator.validator` に渡した関数を使用します。解決ルールの全体と、カスタム関数が満たすべき契約の詳細は [MimeTypeValidator.ja.md](./MimeTypeValidator.ja.md) を参照してください。

`validator.mode` が解決した関数は、採用前に `ArgumentValidator.VALIDATOR_SELF_TEST_CASES` に対して実行されます。いずれかのテストケースで例外を投げた場合、または期待と異なる真偽値を返した場合は、`apply()` が `TypeError` をスローして拒否します。これは、壊れた・想定外の挙動をするvalidatorがそのまま採用され、以降すべてのMIMEタイプ検証が意図せず無効化される事態を防ぐための仕組みです。セルフテストとは別に、`apply()` は `mode: "strict"` または `mode: "format-only"` と一緒に `validator.validator` が渡された場合も拒否します — 渡された関数自体が有効かどうかに関わらず、その組み合わせ自体が矛盾しているためです。同様に、`mode: "custom"` かつ関数が省略され、すでに設定済みのカスタムvalidatorも存在しない場合も拒否します。

`apply()` は省略したプロパティを現在の値のまま維持する部分更新であり、明示的に渡したプロパティだけを書き換えます。これは `validator` の内側にも及びます — `validator` を省略すれば現在のmodeと関数の両方が維持され、`mode` を省略して `validator` オブジェクトだけを渡した場合（例: `{}`）も同様に現在のmodeへフォールバックします。そのため `apply()` を引数なしで呼んでも設定は変化しません。3設定すべてを一括でビルトインのデフォルトへ戻したい場合は `reset()` を使用します。`reset()` は内部的にはデフォルト値（`validator: { mode: "strict" }` を含む）を明示的に指定した `apply()` の呼び出しであり、`apply()` と同じ検証（validatorのセルフテスト等）を経ます。

### 検証ロジックのクラスからの分離

`ClipboardManagerClass` の公開メソッドに対する引数・オプションの検証 — `apply()` の `kbyte` ・`mimetype` ・`validator`、および `write()` ・`writeText()` ・`read()` のペイロードとMIMEタイプ — は、`ClipboardManagerClass` のprivateメソッドとしてではなく、すべて `argument-validation.ts` 内の単一クラス `ArgumentValidator` の静的メソッドとして実装されています。この分離により、「その引数・オプションは妥当か」という判断は `ClipboardManagerClass` のインスタンスという概念を一切知らない `ArgumentValidator` が担い、「妥当な値をクラスがどう扱うか」は状態（`#MAX_CLIPBOARD_DATA_SIZE_BYTES` ・`#ALLOWED_MIME_TYPES` ・`#mimeTypeValidatorMode` ・`#mimeTypeFormatValidator` ・`#textEncoder`）の保持と処理の橋渡しに専念する `index.ts` が担う、という形で責務が分かれます。

`ArgumentValidator` の各静的メソッドは、保持されたインスタンス状態という意味での `this` を一切読みません — 各メソッドが必要とする状態は、呼び出し側が明示的な引数として渡します（例: `ArgumentValidator.assertValidClipboardPayload(data, type, { maxBytes, maxKB }, textEncoder)` ・`ArgumentValidator.resolveMimeTypeValidator(validatorOption, current, builtins)`）。`ArgumentValidator` を単一クラスとしてまとめ、コンストラクタをprivateにしているのは、いずれのメンバーもインスタンス状態を持たないためです — これにより `index.ts` は個別の名前付きインポートを並べる代わりに `import { ArgumentValidator } from "./argument-validation"` の一行でこの一式をまとめてインポート・参照でき、`ArgumentValidator` 自体は決してインスタンス化されません。この設計による帰結は次の通りです。

- あらゆる検証ルールは、`ClipboardManagerClass` のインスタンスを生成することなく、該当する静的メソッドを素の値で直接呼び出すだけで単体テストできます。
- `index.ts` 自体には条件分岐を伴う検証ロジックが一切残らないため、各公開メソッドは現在の状態を小さなパラメータオブジェクトへまとめ、該当する `ArgumentValidator.assert*`/`resolve*` メソッドを呼び出し、（例外が投げられなければ）結果をコミットするだけの短い処理になります。
- 2つの関心事は互いに独立して拡張できます — 検証ルールの追加は `argument-validation.ts` のみに、クラスの保持する状態フィールドの追加は `index.ts` のみに影響します。

## 基本的な使い方

以下に、基本的な使い方を示します。

### ディレクトリ構成とインポート関係

`index.ts` は `./validator/mimetype-strict` から `strictMimeTypeValidator` を、`./validator/mimetype-format-only` から `formatOnlyMimeTypeValidator` をそれぞれインポートします（`apply()` の `validator.mode` が呼び出し時にどちらを使うかを選択します）ほか、`./argument-validation` から `ArgumentValidator` クラスと `ValidatorOption` 型をインポートします。`argument-validation.ts` 自体は `./types` から `MimeTypeValidator` 型・`MimeTypeValidatorMode` 型をインポートします。プロジェクト全体のディレクトリ構成は [README.ja.md](./README.ja.md) を参照してください。

### サンプルコード

```typescript
import { ClipboardManager } from './index';

// テキストをクリップボードへ書き込む
await ClipboardManager.writeText('Hello, World!');

// クリップボードのテキストを読み込む
const text = await ClipboardManager.readText();
console.log(text);
```

## APIリファレンス

### `ClipboardManager.apply(options?)`

最大データサイズ・許可MIMEタイプ一覧・MIMEタイプ形式検証関数を変更します。省略したプロパティは現在の値のまま維持されます（部分的な更新）。

- **`options: ApplyOptions`**: 設定オプション。省略したプロパティは現在の値を維持します。
- **戻り値**: `void`
- **スローされるエラー**: `kbyte` が正の有限数でない場合、`mimetype` が空配列または解決後のvalidatorの検証を満たさない要素を含む場合、`validator` が `{ mode?, validator? }` の形をしたオブジェクトでない場合、`validator.mode` が `"strict"` ・`"format-only"` ・`"custom"` のいずれでもない場合、`mode: "strict"` または `mode: "format-only"` と一緒に `validator.validator` が渡された場合、`mode: "custom"` に `validator.validator` がなく設定済みのカスタムvalidatorも存在しない場合、または解決後のvalidator関数がセルフテストに合格しない場合に `TypeError` をスローします。

#### `ApplyOptions` オブジェクト / インターフェース

| プロパティ | 型 | 説明 |
| :--- | :--- | :--- |
| `kbyte` | `number`（省略可） | 許可する最大データサイズ（KB単位）。省略時は現在設定されている値（初期値: 10240 / 10 MB相当） |
| `mimetype` | `string[]`（省略可） | 許可するMIMEタイプの配列。省略時は現在の許可リスト（初期値: デフォルトの許可リスト） |
| `validator` | `ValidatorOption`（省略可） | MIMEタイプの形式検証の選択。省略時は現在設定されているmode・関数（初期値: mode `"strict"` 、`strictMimeTypeValidator`）を維持します。解決ルールの全体と `"custom"` 関数が満たすべき契約は [MimeTypeValidator.ja.md](./MimeTypeValidator.ja.md) を参照してください |

#### `ValidatorOption` オブジェクト / インターフェース

| プロパティ | 型 | 説明 |
| :--- | :--- | :--- |
| `mode` | `"strict" \| "format-only" \| "custom"`（省略可） | 採用するvalidatorの種類。省略時は現在設定されているmodeを維持します |
| `validator` | `MimeTypeValidator`（省略可） | カスタムのvalidator関数。`mode` が `"custom"` のときのみ使用・許可されます。`"strict"` ・`"format-only"` と一緒に渡すとエラーになります |

### `ClipboardManager.reset()`

最大データサイズ・許可MIMEタイプ・MIMEタイプ形式バリデータ（mode `"strict"`）を、すべてビルトインのデフォルト設定に戻します。内部的にはデフォルト値を明示的に指定した `apply()` の呼び出しであり、`apply()` と同じ検証を経ます。

- **戻り値**: `void`

### `ClipboardManager.read()`

クリップボード上のすべてのデータを読み込みます。各 `ClipboardItem` が広告するMIMEタイプすべてが許可MIMEタイプ一覧に含まれること、および対応するBlobのサイズが上限以内であることを確認してから返します。

- **戻り値**: `Promise<ClipboardItems | false>` — 成功時はクリップボードの `ClipboardItems`、エラー発生時・許可外のMIMEタイプを含む場合・サイズ上限を超える場合は `false`

### `ClipboardManager.readText()`

クリップボードのテキストを読み込みます。

- **戻り値**: `Promise<string | false>` — 成功時はクリップボードのテキスト、エラー発生時は `false`

### `ClipboardManager.write(data, mimeType)`

指定したMIMEタイプでデータをクリップボードへ書き込みます。

- **`data: BlobPart`**: 書き込むデータ（`string | Blob | ArrayBuffer | ArrayBufferView`）
- **`mimeType: string`**: データのMIMEタイプ。許可MIMEタイプ一覧に含まれる必要があります
- **戻り値**: `Promise<boolean>` — 成功時は `true`、エラー発生時は `false`

### `ClipboardManager.writeText(data)`

テキストをクリップボードへ書き込みます。

- **`data: string`**: 書き込むテキスト
- **戻り値**: `Promise<boolean>` — 成功時は `true`、エラー発生時は `false`

### `ClipboardManager.clear()`

クリップボードの内容を消去します。

- **戻り値**: `Promise<boolean>` — 成功時は `true`、エラー発生時は `false`

## 動作仕様

### 1. サイズ検証

`write()` ・`writeText()` ・`read()` は、対象データのバイト数（文字列はUTF-8エンコード後のバイト数、Blob・ArrayBuffer・ArrayBufferViewはそのバイト長）を、`apply()` で設定した上限（デフォルト: 10240 KB）と比較します。上限を超える場合は `TypeError` をスローし、呼び出し元には `false` が返ります。

`SharedArrayBuffer` を参照するArrayBufferViewは、サイズ検証の対象から除外され、常に不正な値として扱われます。

### 2. MIMEタイプ検証

`write()` ・`read()` は、対象のMIMEタイプが許可MIMEタイプ一覧（`apply()` の `mimetype` で設定、デフォルトは `application/json` ・`text/plain` ・`text/html` ・`text/csv` ・`text/xml` ・`text/markdown` ・`image/png` ・`image/jpeg` ・`image/gif` ・`image/webp`）に含まれるかを確認します。含まれない場合は `TypeError` をスローします。

### 3. `apply()` によるvalidatorモードの解決とセルフテスト

`apply()` が呼び出されると、まず `validator` オプションを単一の `{ mode, validatorFn }` に解決します（全体の解決ルールは [MimeTypeValidator.ja.md](./MimeTypeValidator.ja.md) の「validatorモードの解決」を参照してください）。`validator` を省略した場合は現在のmodeと関数を維持し、`mode: "strict"` ・`"format-only"` は対応するビルトイン実装を選び、これらと一緒に `validator.validator` が渡された場合は拒否します。`mode: "custom"` は `validator.validator` を採用し、省略時は現在のmodeがすでに `"custom"` であればその関数を再利用します。それ以外の `mode` は拒否します。

解決された `validatorFn`（`validator` 省略時は現在設定されている関数、初期値は mode `"strict"` の `strictMimeTypeValidator`）は、`ArgumentValidator.VALIDATOR_SELF_TEST_CASES` の各テストケースに対して実行されます。関数でない値が渡された場合、いずれかのテストケースで例外を投げた場合、または期待される真偽値と異なる値を返した場合は、`TypeError` をスローして `apply()` 全体を中断します。この検証を通過したvalidatorのみが、以降の `mimetype` 要素の検証および内部の形式検証関数として採用されます。セルフテストが検証する契約の詳細は [MimeTypeValidator.ja.md](./MimeTypeValidator.ja.md) を参照してください。

### 4. `apply()` の部分更新と `reset()` による一括リセット

`apply()` は、渡した `ApplyOptions` のうち省略したプロパティについて、その時点でインスタンスに設定されている現在の値をそのまま維持します。これは `validator.mode` にも及びます — `validator` オブジェクト自体は渡されたが `mode` が省略された場合も、現在のmodeへフォールバックします。そのため `apply()` を引数なしで呼んでも設定は変化しません。`reset()` は、`kbyte` ・`mimetype` ・`validator: { mode: "strict" }` の3つすべてにビルトインのデフォルト設定の値を明示的に指定した `apply()` の呼び出しであり、3設定を一括でデフォルトへ戻します。

## エラーハンドリング

- **`apply()` の引数が不正な場合:** `TypeError` をスローします（`kbyte` が正の有限数でない、`mimetype` が空配列または解決後のvalidatorの検証に失敗する要素を含む、`validator` が `{ mode?, validator? }` の形をしたオブジェクトでない、`validator.mode` が `"strict"` ・`"format-only"` ・`"custom"` のいずれでもない、`mode: "strict"` または `mode: "format-only"` と一緒に `validator.validator` が渡された、`mode: "custom"` に `validator.validator` がなく設定済みのカスタムvalidatorも存在しない、または解決後のvalidator関数が `ArgumentValidator.VALIDATOR_SELF_TEST_CASES` のいずれかのケースで例外を投げる・期待値と異なる値を返す場合）。`reset()` は内部的に `apply()` を呼び出すため、同じ条件で `TypeError` をスローしえます（渡す値はビルトインのデフォルト設定であるため、通常は発生しません）。
- **`read()` ・`readText()` ・`write()` ・`writeText()` ・`clear()` の実行中に例外が発生した場合:** 例外を捕捉し、`console.error` に `ERROR(clipboard): Exception: failed to perform clipboard operation in ClipboardManager.{メソッド名} — {内容}` という形式でメッセージを出力したうえで、`false` を返します。`DOMException` の `NotAllowedError` ・`SecurityError` は「Permission denied」というメッセージに変換され、それ以外の `DOMException` ・`Error` はエラー名・メッセージ（`error.message`）を出力します。スタックトレースはコンソールに出力しません。

## 実行コンテキスト

このモジュールは `navigator.clipboard` に依存するため、以下の環境での使用を想定しています。

- ✓ ブラウザのメインドキュメントコンテキスト（`navigator.clipboard` にアクセス可能な環境）
- ✗ Web Workers（`navigator.clipboard` は公開されていないため使用不可）
- ✗ `navigator` オブジェクトが存在しないNode.js等のサーバーサイド環境

## 高度な使い方

### 設定を完全にデフォルトへ戻す

`apply()` で変更した設定を、最大データサイズ・許可MIMEタイプ・validatorも含めてすべてビルトインのデフォルト設定に戻す場合は `reset()` を使用します。

```typescript
import { ClipboardManager } from './index';

ClipboardManager.reset();
```

### validatorモードの切り替え

```typescript
import { ClipboardManager } from './index';

// カスタムの、IANA未登録のMIMEタイプを許可する
ClipboardManager.apply({ validator: { mode: 'format-only' } });

// 標準のRFC 6838 + IANAトップレベルタイプ照合に戻す
ClipboardManager.apply({ validator: { mode: 'strict' } });
```

`mode: "custom"` のvalidator関数を実装・注入する方法、および解決ルールの全体は [MimeTypeValidator.ja.md](./MimeTypeValidator.ja.md) の「高度な使い方」を参照してください。

## 注意事項

### `apply()` は省略したプロパティを現在の値のまま維持します（部分更新）

`apply()` は呼び出しのたびに、渡した `ApplyOptions` のうち明示的に指定したプロパティのみを書き換えます。個別のプロパティを省略した場合、そのプロパティはその時点の現在値のまま変化しません（ビルトインのデフォルト値には戻りません）。これは `validator` の内側にも及びます — `mode` を省略して `validator` を渡した場合も、現在のmodeを維持する点は `validator` を丸ごと省略した場合と同じです。複数箇所から `apply()` を呼び出すと、設定は呼び出し順に積み重なっていきます。3設定すべてを一括でビルトインのデフォルトに戻したい場合は `reset()` を使用します。

### `mode: "custom"` 以外では `validator.validator` は拒否されます

`validator.validator` を `mode: "strict"` または `mode: "format-only"` と一緒に渡すと、渡した関数自体が `MimeTypeValidator` の契約を満たすかどうかに関わらず常に拒否されます — 黙って無視されることはありません。`validator.validator` を読むのは `mode: "custom"` のときのみです。

### `mimetype` の検証は呼び出し時のvalidatorに依存します

`apply()` の `mimetype` 配列の各要素は、その呼び出しで指定された（または省略時のデフォルトの）`validator` によって検証されます。別のタイミングで設定済みの形式検証関数は使用されません。

### `SharedArrayBuffer` が存在しない環境について

`SharedArrayBuffer` を参照する値のサイズ検証は `typeof SharedArrayBuffer !== "undefined"` のガードを経由するため、`SharedArrayBuffer` がグローバルに存在しない環境（クロスオリジン分離が有効でないブラウザ等）でも例外は発生しません。

## 依存関係

- **内部依存:**
	- `./argument-validation`: `ArgumentValidator` — 引数・オプションの検証ロジック一式（静的メソッド）。詳細は上記「検証ロジックのクラスからの分離」を参照してください
	- `./types`: `MimeTypeValidator` 型、`MimeTypeValidatorMode` 型
	- `./validator/mimetype-strict`: 標準のMIMEタイプ形式検証（`strictMimeTypeValidator`）。デフォルト（`mode: "strict"`）として使用します
	- `./validator/mimetype-format-only`: 構文チェックのみのMIMEタイプ形式検証（`formatOnlyMimeTypeValidator`）。`mode: "format-only"` で使用します
- **外部依存:** なし

## 参照

- [Clipboard API - MDN](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API)
- [Async Clipboard API compatibility - caniuse](https://caniuse.com/async-clipboard)
- [Clipboard API and events - W3C](https://w3c.github.io/clipboard-apis/)

## ライセンス

このプロジェクトは [MIT License](../../../../../../LICENSE.md) の下で公開されています。

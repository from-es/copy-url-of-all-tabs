# MimeTypeValidator

**Last Updated**: 2026-08-08

`MimeTypeValidator` 型（`types.ts` で定義）として実装すべき最低限の動作仕様ドキュメントです。カスタムのMIMEタイプ検証関数を自作・差し替える場合の仕様書として使用します。

## 概要

`MimeTypeValidator` は `(mimeType: string) => boolean` というシグネチャを持つ関数型です。`ClipboardManager.apply()` の `validator` オプションは `{ mode, validator? }` の形をしたオブジェクトであり、`mode` によってこの型の実装のうちどれを採用するかを選択します。呼び出し側（`index.ts`）は具体的な検証ロジックの中身を一切知らず、この関数シグネチャにのみ依存します。

`validator/` 配下に、この契約を満たす2つのビルトイン実装があり、いずれも `validator.mode` から選択できます。

- `mimetype-strict.ts` の `strictMimeTypeValidator`（`mode: "strict"` 、デフォルト）: RFC 6838の構文規則＋IANAトップレベルタイプの実在チェックを行う、標準の実装
- `mimetype-format-only.ts` の `formatOnlyMimeTypeValidator`（`mode: "format-only"`）: `type/subtype` の構文チェックのみを行う、より緩い実装

3つ目の `mode: "custom"` は、`validator.validator` として渡した任意の関数を採用します。どちらのビルトインでも要件を満たせないプロジェクト（例: 外部ライブラリでの登録確認）向けの選択肢です。

## 主な機能

- **型契約:** `(mimeType: string) => boolean` というシグネチャを持つ任意の関数を実装として使用できます。
- **modeによる選択:** `apply()` の `validator` オプションは `{ mode: "strict" | "format-only" | "custom", validator? }` の形をとります。`mode` が実装を選び、`validator` は `"custom"` の場合のみ関数を渡します。
- **セルフテストによる実行時の契約強制:** `ClipboardManager.apply()` は、`mode` が解決した関数を採用する前に固定のテストケース集合（`ArgumentValidator.VALIDATOR_SELF_TEST_CASES`、`argument-validation.ts` で定義）に対して実行し、契約を満たすことを確認します。
- **ビルトインのリファレンス実装:** `strictMimeTypeValidator`（標準、RFC 6838準拠）と `formatOnlyMimeTypeValidator`（構文チェックのみ）のいずれも `mode` から到達可能であり、デッドコードになりません。
- **modeを含む部分更新:** `apply()` で `validator` を省略すると、現在のmode・関数の両方が維持されます。`validator` を渡しても `mode` を省略した場合も、現在のmodeを維持します。

## 設計思想

MIMEタイプの形式検証は、プロジェクトによって求められる厳密さが異なります（例: IANA未登録のカスタムMIMEタイプを許可したいプロジェクトもあれば、`mime-types` 等の外部ライブラリで厳密にIANA登録済みかどうかまで確認したいプロジェクトもあります）。この差異を吸収するため、検証ロジックを `MimeTypeValidator` という関数型として抽象化し、`ClipboardManager` 本体から切り離しています。さらに `apply()` は `validator.mode` によって実装を選択する方式を採用し、2つのビルトイン（`"strict"` ・`"format-only"`）と、それ以外のケースに対応する為の選択肢（`"custom"`）を用意しています。

`mode` が解決した関数は、採用前に `ArgumentValidator.VALIDATOR_SELF_TEST_CASES` に対して実行されます。これは、壊れた・想定外の挙動をするvalidatorがそのまま採用され、以降すべてのMIMEタイプ検証が意図せず無効化される事態を防ぐための仕組みです。この実行時チェックがある以上、`MimeTypeValidator` の実装は次の2点を満たす必要があります。

- **文字列以外の値を渡されても例外を投げない:** `ArgumentValidator.VALIDATOR_SELF_TEST_CASES` は `Symbol` ・`null` ・`undefined` ・オブジェクト・配列など、多様な非文字列値を実際に渡してテストします。TypeScriptの型定義上は引数が `string` であっても、実行時にこれらの値が渡される可能性がある前提で実装する必要があります。
- **厳密なbooleanを返す:** `true`/`false` のいずれとも異なる値（truthy/falsyな値を含む）を返した場合、セルフテストは失敗として扱います。

## 基本的な使い方

以下に、基本的な使い方を示します。

### ディレクトリ構成とインポート関係

```text
ClipboardManager/
├── types.ts                    MimeTypeValidator型、MimeTypeValidatorMode型
└── validator/
    ├── mimetype-format-only.ts   構文チェックのみの簡易なMIMEタイプ形式検証（mode: "format-only"）
    └── mimetype-strict.ts        標準のMIMEタイプ形式検証（RFC 6838構文 + IANAトップレベルタイプ照合）（mode: "strict"）
```

`validator/mimetype-format-only.ts` と `validator/mimetype-strict.ts` は、いずれも `../types` から `MimeTypeValidator` 型をインポートします。

### サンプルコード

```typescript
import type { MimeTypeValidator } from './types';
import { ClipboardManager } from './index';

// カスタムのMimeTypeValidator実装。下記「型契約」の通り、単純な "text/plain" に
// 対しても true を返す必要があります
const myValidator: MimeTypeValidator = (mimeType) => {
  if (typeof mimeType !== 'string') {
    return false;
  }
  return /^[A-Za-z0-9][\w.+-]*\/[A-Za-z0-9][\w.+-]*$/.test(mimeType);
};

ClipboardManager.apply({ validator: { mode: 'custom', validator: myValidator } });
```

## APIリファレンス

### `MimeTypeValidator`（型）

`(mimeType: string) => boolean` というシグネチャを持つ関数型です。`types.ts` で定義されます。

- **`mimeType: string`**: 検証対象のMIMEタイプ文字列
- **戻り値**: `boolean` — `mimeType` を妥当と判断する場合に `true`

### `MimeTypeValidatorMode`（型）

`"strict" | "format-only" | "custom"` です。`types.ts` で定義されます。`ClipboardManager.apply()` の `validator.mode` がどの `MimeTypeValidator` 実装を採用するかを選択します — 詳細は下記「validatorモードの解決」を参照してください。

### `strictMimeTypeValidator(mimeType)`

`validator/mimetype-strict.ts` からエクスポートされる、標準の `MimeTypeValidator` 実装です。

- **`mimeType: string`**: 検証対象のMIMEタイプ文字列
- **戻り値**: `boolean` — RFC 6838の構文規則を満たし、かつトップレベルタイプがIANA登録済み集合に含まれる場合に `true`

`validator/mimetype-strict.ts` は、この関数に加えて内部で使用する `MIME_TYPE_FORMAT_REGEX`（構文チェック用正規表現）と `IANA_TOP_LEVEL_TYPES`（IANA登録済みトップレベルタイプの集合）もエクスポートします。

### `formatOnlyMimeTypeValidator(mimeType)`

`validator/mimetype-format-only.ts` からエクスポートされる、構文チェックのみを行う `MimeTypeValidator` 実装です。

- **`mimeType: string`**: 検証対象のMIMEタイプ文字列
- **戻り値**: `boolean` — `type/subtype` の構文を満たす場合に `true`（トップレベルタイプの実在性は問いません）

## 動作仕様

### 1. 型契約

`MimeTypeValidator` を実装する関数は、以下を満たす必要があります。

- 引数として文字列以外の値（`null` ・`undefined` ・数値・真偽値・オブジェクト・配列・`Symbol` ・関数・`Date` ・`RegExp` ・`Map` ・`Set` ・`ArrayBuffer` ・`Blob` ・`Promise` ・`Error` 等）を渡されても、例外を投げず `false` を返すこと
- 戻り値は厳密な `true` または `false` であること（truthy/falsyな他の値ではなく、`boolean` 型そのもの）
- 同期関数であること（`Promise` を返す非同期実装は、セルフテストの `result !== expected` 比較で常に不一致となり拒否されます）

### 2. セルフテストによる契約の検証（`ArgumentValidator.VALIDATOR_SELF_TEST_CASES`）

`argument-validation.ts` で定義される `ArgumentValidator.VALIDATOR_SELF_TEST_CASES` は、`ClipboardManager.apply()` が `validator.mode` の解決結果（2つのビルトインおよび `"custom"` 関数）を採用する前に実行するテストケース集合です。以下の3カテゴリで構成されます。

- **正しい `type/subtype` 形式の文字列**（`"text/plain"`）: `true` を返すことを期待します
- **不正な形式の文字列**（`"textplain"` ・`"text/plain/extra"` ・`"text/"` ・`"/plain"` ・前後や内部に空白を含むもの等）: `false` を返すことを期待します
- **文字列以外の値**（`null` ・`undefined` ・数値・真偽値・オブジェクト・配列・`Symbol` ・関数・`Date` ・`RegExp` ・`Map` ・`Set` ・`WeakMap` ・`WeakSet` ・`ArrayBuffer` ・`Uint8Array` ・`Blob` ・`DataView` ・`Promise` ・`Error`）: 例外を投げず `false` を返すことを期待します

いずれかのケースで例外を投げた場合、または期待した真偽値と異なる値を返した場合、`ClipboardManager.apply()` は `TypeError` をスローしてそのvalidatorを拒否します。詳細な実行タイミングは [index.ja.md](./index.ja.md) の「`apply()` によるvalidatorモードの解決とセルフテスト」を参照してください。

### 3. validatorモードの解決

`apply()` の `validator` オプションは `{ mode?: MimeTypeValidatorMode; validator?: MimeTypeValidator }` の形をとります。セルフテストが実行される前に、`apply()` はこのオプションを単一の `MimeTypeValidator` 関数へ、以下の規則に沿って解決します。

| `options.validator` | `mode` | `validator`（関数） | 結果 |
| :--- | :--- | :--- | :--- |
| 省略 | — | — | 現在設定されているmodeと関数を維持します（部分更新） |
| あり | 省略 | — | 現在設定されているmodeにフォールバックし、以降はこの表に従います — つまり `{}` を渡すのは `validator` を丸ごと省略するのと同じ挙動になります |
| あり | `"strict"` | 省略 | `strictMimeTypeValidator` を採用します |
| あり | `"strict"` | あり | **拒否**（`TypeError`）。`MimeTypeValidator` の契約を満たす関数であっても、`"strict"` ・`"format-only"` と一緒には受け付けません |
| あり | `"format-only"` | 省略 | `formatOnlyMimeTypeValidator` を採用します |
| あり | `"format-only"` | あり | **拒否**（`TypeError`）。理由は上記と同じです |
| あり | `"custom"` | あり | 渡された関数を採用します（この後もセルフテストの対象になります） |
| あり | `"custom"` | 省略 | **現在のmodeがすでに `"custom"` の場合に限り**、現在設定されている関数を再利用します。それ以外の場合はフォールバック先がなく `TypeError` をスローします |
| あり | 上記以外 | — | **拒否**（`TypeError`）: 未知のmode |
| あり | — | —（オブジェクトでない。例: 配列や裸の関数） | **拒否**（`TypeError`）: 形が不正 |

裸の関数を `validator` として渡す（mode導入前のAPI）方法は、形が不正として拒否されます。`{ mode: "custom", validator: fn }` という形に包み直す必要があります。

`"strict"`/`"format-only"` と関数を同時に渡した場合は、その関数を黙って無視するのではなく常に拒否します。これは、呼び出し側が「自分の渡した関数が使われる」と誤解したまま、見かけ上は成功する検証が走ってしまう事態を避けるためです。

### 4. `strictMimeTypeValidator` の検証内容

次の2段階でMIMEタイプ文字列を検証します。

- `type/subtype` の構文（RFC 6838の `restricted-name` 構文: 先頭は英数字、以降は `ALPHA / DIGIT / "!" / "#" / "$" / "&" / "-" / "^" / "_" / "." / "+"` のみ、type・subtypeともに最大127文字）を満たすこと
- トップレベルタイプ（`/` より前の部分）が、IANAが管理するトップレベルメディアタイプの一覧（`application` ・`audio` ・`font` ・`haptics` ・`image` ・`message` ・`model` ・`multipart` ・`text` ・`video`、"example" は文書・テスト専用のため除外）に含まれること

subtype自体が実際にIANAへ登録されているかどうかは確認しません。

### 5. `formatOnlyMimeTypeValidator` の検証内容

`type/subtype` の構文のみを検証します。先頭文字はRFC 6838の `restricted-name-first`（ALPHA / DIGIT）に合わせて英数字に限定しますが、2文字目以降のチェックは `strictMimeTypeValidator` より緩く、トップレベルタイプの実在チェックも行いません。IANA未登録のカスタムMIMEタイプ（例: `application/vnd.example.widget+json`）も許可したい場合に用います。

## エラーハンドリング

- **`validator.mode` が `"strict"` または `"format-only"` で、かつ `validator.validator` も渡された場合:** セルフテストを実行するまでもなく `ClipboardManager.apply()` が `TypeError` をスローします — 詳細は上記「validatorモードの解決」を参照してください
- **`validator.mode` が `"custom"` で `validator.validator` が省略され、設定済みのカスタムvalidatorも存在しない場合:** `ClipboardManager.apply()` が `TypeError` をスローします
- **`validator.mode` が未知の文字列の場合:** `ClipboardManager.apply()` が `TypeError` をスローします
- **`validator` が `{ mode?, validator? }` の形をしたオブジェクトでない場合**（裸の関数・配列・`null` 等）: `ClipboardManager.apply()` が `TypeError` をスローします
- **セルフテストのいずれかのケースで例外を投げた場合:** `ClipboardManager.apply()` が `TypeError` をスローし、解決された関数は採用されません
- **セルフテストのいずれかのケースで期待と異なる真偽値を返した場合:** 同様に `ClipboardManager.apply()` が `TypeError` をスローし、解決された関数は採用されません
- **`mode: "custom"` で渡された `validator.validator` が関数でない場合:** セルフテスト冒頭の `typeof validator !== "function"` チェックが `TypeError` をスローします

いずれの場合も、直前まで採用されていたmode・validator関数（またはビルトインのデフォルト）はそのまま維持され、`apply()` 呼び出し全体（`kbyte` ・`mimetype` の変更を含む）が中断されます。

## 実行コンテキスト

`MimeTypeValidator` の実装はDOM・ブラウザAPIに依存しない純粋なロジック関数であるため、以下のいずれの環境でも使用できます。

- ✓ ブラウザのメインドキュメントコンテキスト
- ✓ Web Workers
- ✓ Node.js等のサーバーサイド環境

## 高度な使い方

### カスタムvalidatorの実装

外部ライブラリを使い、実際にIANA等へ登録されているMIMEタイプかどうかまで確認するvalidatorを実装できます。この場合、`typeof mimeType === "string"` のガードを先頭に置く必要があります——`ClipboardManager.apply()` は `ArgumentValidator.VALIDATOR_SELF_TEST_CASES` で `Symbol` 等の非文字列値も渡してvalidatorをセルフテストするため、文字列専用のメソッドを無条件に呼ぶ実装は例外を投げて拒否されます。

```typescript
import mimeTypes from 'mime-types';

ClipboardManager.apply({
  kbyte: 10240,
  mimetype: ['text/plain', 'image/png'],
  validator: {
    mode: 'custom',
    validator: (mimeType) =>
      typeof mimeType === 'string' &&
      Object.prototype.hasOwnProperty.call(mimeTypes.extensions, mimeType.toLowerCase())
  }
});
```

`mime-types` の `lookup()` はファイルパス/拡張子からMIMEタイプを逆引きする関数であり、MIMEタイプ文字列そのものを渡しても正しく判定できません（常にfalseになります）。登録済みMIMEタイプかどうかを見るには、上記のように `.extensions` テーブルのキーとして存在するかを確認します。

### `formatOnlyMimeTypeValidator` への切り替え

IANA未登録のカスタムMIMEタイプも許可したい場合は、`mode: "format-only"` を指定してビルトインの緩い実装に切り替えます。`"custom"` と異なり、`formatOnlyMimeTypeValidator` 自体をインポートする必要はありません — `index.ts` がすでに参照を保持しています。

```typescript
import { ClipboardManager } from './index';

ClipboardManager.apply({
  mimetype: ['application/vnd.example.widget+json'],
  validator: { mode: 'format-only' }
});
```

### 複数回の呼び出しにまたがるカスタムvalidatorの再利用

`mode: "custom"` を一度採用した後は、`validator` を省略する（または関数を渡さずに `{ mode: "custom" }` とする）ことで、`mimetype` や `kbyte` だけを変更しつつ同じカスタムvalidatorを維持できます——詳細は上記「validatorモードの解決」を参照してください。

```typescript
ClipboardManager.apply({ validator: { mode: 'custom', validator: myValidator } });

// 以降: 許可リストだけを変更する。myValidator はそのまま有効
ClipboardManager.apply({ mimetype: ['application/vnd.example.widget+json'] });
```

## 注意事項

### 文字列以外の入力に対して例外を投げないことが必須です

`ClipboardManager.apply()` は、`validator.mode` が解決した関数を `ArgumentValidator.VALIDATOR_SELF_TEST_CASES` の全ケースに対して実行します。このテストケース集合には `Symbol` ・`Date` ・`Map` 等、多様な非文字列値が含まれるため、`mimeType.toLowerCase()` のような文字列専用メソッドを型ガードなしで呼び出す実装は、これらのケースで例外を投げて `apply()` から拒否されます。カスタムvalidatorの先頭には、必ず `typeof mimeType === "string"` によるガードを置きます。

### `mode: "custom"` 以外では `validator.validator` は拒否されます

`validator.validator` を `mode: "strict"` または `mode: "format-only"` と一緒に渡すと、渡した関数が `MimeTypeValidator` の契約を満たすかどうかに関わらず常に拒否されます——上記「validatorモードの解決」を参照してください。`validator.validator` を読むのは `mode: "custom"` のときのみです。

## 依存関係

- **内部依存:**
	- `../types`（`validator/` 配下から見た相対パス）: `MimeTypeValidator` 型
- **外部依存:**
	- なし（ビルトインの2実装はいずれも依存ライブラリを必要としません）
	- `mime-types`（任意）: IANA登録済みMIMEタイプとの厳密な照合を行うカスタムvalidatorを実装する場合の例として使用

## 参照

- [RFC 6838: Media Type Specifications and Registration Procedures](https://www.rfc-editor.org/rfc/rfc6838)
- [Media Types - IANA](https://www.iana.org/assignments/media-types/media-types.xhtml)

## ライセンス

このプロジェクトは [MIT License](../../../../../../LICENSE.md) の下で公開されています。

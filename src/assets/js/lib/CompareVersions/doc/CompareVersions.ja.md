# CompareVersions

**Last Updated**: 2026-08-24

Semantic Versioning (SemVer) 形式のバージョン文字列を比較するためのユーティリティです。外部ライブラリである `node-semver` を内包し、アダプターパターンを用いて独自のインターフェースを公開することで、コードベース全体が特定の外部パッケージに直接依存することを防いでいます（疎結合化）。

## 概要

アプリケーションのアップデートや機能フラグの制御など、バージョン間の先後関係や等価性を判定する処理は多くの場面で必要になります。`CompareVersions` は、そうしたバージョン比較ロジックを行うためのユーティリティです。

このユーティリティは、静的クラスとして設計されています。初期化処理や状態（ステート）管理を必要とせず、インポートしてすぐにバージョン比較を実行できます。

また、不完全なバージョン表記（例: `"1.2"` や `"v2"`）、前後の余分な空白、大文字のプレフィックスなどの様々な表記に対しても、内部の正規化処理によって SemVer 形式に補正した上で比較を行います。

## 主な機能

- **依存ライブラリのカプセル化:** アダプターパターンの採用により、`node-semver` への直接的な依存を本モジュール内部に限定し、将来的なライブラリの変更や仕様変更に伴う影響を低減。
- **明確な比較インターフェース:** `gt` （より大きい）, `gte` （以上）, `lt` （より小さい）, `lte` （以下）, `eq` （等しい） の5つの比較メソッドを提供。
- **自動正規化:** 比較実行前に、入力文字列に対して `node-semver` が提供するクリーンアップ（`clean`）と補正（`coerce`）を自動で適用し、表記の揺らぎによる比較エラーを抑制。
- **複数型のサポート:** 比較対象のバージョンとして `string` 型に加え、`number` 型（例: `2` や `1.5`）も指定可能。
- **オプションによる挙動制御:** `CompareOptions` を介して、`loose`（曖昧なバージョン判定の許容）や `includePrerelease`（比較におけるプレリリース版の包含）などのオプションを指定可能。
- **例外スローによるエラー検知:** 正規化後も有効な SemVer 形式として解釈できない入力に対しては、誤った結果を返さずに詳細なメッセージを含む例外（`Error`）をスロー。
- **厳密な妥当性検証:** `isValidSemVer(version)` は、比較メソッドで使われる `node-semver` の `clean`/`coerce` 関数による正規化を行わず、渡された値そのものが SemVer として妥当かどうかを検証します。例外はスローせず、不正な値は単に `false` を返します。

## 設計思想

`CompareVersions` は、外部ライブラリの実装詳細をアプリケーション全体に伝播させないことを主な目的として設計されています。

- **アダプターパターンの採用:** `node-semver` への直接依存を `Implementation` クラス内部に限定し、公開インターフェース（`CompareVersionsInterface`）を介してのみアクセスできるようにしています。将来別のバージョン比較ライブラリへ切り替える場合も、影響範囲はこのモジュール内部に留まります。
- **静的クラスとしての公開:** 本モジュールは状態を持たないため、インスタンスそのものが不要です。すべてのメソッドを `static` にし、コンストラクタを `private` にすることで、誤って `new CompareVersions()` と記述した場合に型チェックの時点で検出できます。内部の基底クラスも `abstract` にしているため、モジュール内部でも誤ってインスタンス化することはできません。
- **`validate` と `validateStrict` の使い分け:** `gt` / `gte` / `lt` / `lte` / `eq` は呼び出し側の利便性を優先し、`clean`/`coerce` による正規化を経てから比較を行います。一方 `isValidSemVer` は「渡された値そのものが妥当か」を検証する用途のため、正規化によって別の値を検証してしまうことを避け、正規化を行わない専用の検証処理（`validateStrict`）を独立して持たせています。

## 基本的な使い方

以下に、基本的な使い方を示します。

### ディレクトリ構成とインポート関係

```text
CompareVersions/
├── index.ts                  (CompareVersions)
├── ComparatorUtils.ts        (ComparatorUtils)
└── doc/
    ├── README.ja.md          (目次ポータル)
    ├── README.md             (目次ポータル: 英語版)
    ├── CompareVersions.ja.md (このファイル)
    ├── CompareVersions.md    (英語版)
    ├── ComparatorUtils.ja.md (ComparatorUtils 動作仕様)
    ├── ComparatorUtils.md    (ComparatorUtils 動作仕様: 英語版)
    ├── Samples.ja.md         (実装サンプル集)
    └── Samples.md            (実装サンプル集: 英語版)
```

`ComparatorUtils.ts` は `index.ts` から `CompareVersions` をインポートしており、比較ロジック自体は一切持ちません。

### サンプルコード

```typescript
import { CompareVersions } from './CompareVersions';

// 1. 基本的な比較操作 (greater than, less than など)
console.log(CompareVersions.gt('2.0.0', '1.9.9'));  // true
console.log(CompareVersions.lt('1.0.0', '2.0.0'));  // true
console.log(CompareVersions.eq('1.2.3', '1.2.3'));  // true

// 2. 自動正規化（空白や 'v' プレフィックスの除去、バージョンの自動補完）
console.log(CompareVersions.eq('  v1.0.0  ', '1.0.0'));  // true
console.log(CompareVersions.gte('2', '1.8.0'));          // true（2.0.0 に補完）
console.log(CompareVersions.lt('1.2', '1.2.3'));         // true（1.2.0 に補完）

// 3. 数値（number）の直接入力もサポート
console.log(CompareVersions.gte(2, 1.5));  // true
```

## APIリファレンス

`CompareVersions` 静的クラスは、以下のメソッドを公開しています。すべての比較メソッドは共通の引数シグネチャを持ち、結果を `boolean` で返します。

### `CompareVersions.gt(v1, v2, options)`
`v1` が `v2` より大きいか（`v1 > v2`）を判定します。

### `CompareVersions.gte(v1, v2, options)`
`v1` が `v2` 以上であるか（`v1 >= v2`）を判定します。

### `CompareVersions.lt(v1, v2, options)`
`v1` が `v2` より小さいか（`v1 < v2`）を判定します。

### `CompareVersions.lte(v1, v2, options)`
`v1` が `v2` 以下であるか（`v1 <= v2`）を判定します。

### `CompareVersions.eq(v1, v2, options)`
`v1` と `v2` が等しいか（`v1 === v2`）を判定します。

#### 共通の引数と戻り値

- **`v1: string | number`**: 比較対象となる1つ目のバージョン。
- **`v2: string | number`**: 比較対象となる2つ目のバージョン。
- **`options?: CompareOptions`**: （オプショナル）比較時の挙動を制御するオプションオブジェクト。
- **戻り値**: `boolean` - 比較条件を満たしている場合は `true`、そうでない場合は `false`。
- **スローされるエラー**: `Error` - 正規化後も `v1` または `v2` が有効な SemVer として解釈できない場合。詳細は[例外（エラー）ハンドリング](#例外エラーハンドリング)を参照。

### `CompareVersions.isValidSemVer(version)`

`version` が渡された値そのままの状態で、Semantic Versioning として妥当かどうかを検証します。処理の詳細は[動作仕様](#2-isvalidsemver-の判定処理)を参照してください。

- **`version: unknown`**: 検証対象の値。
- **戻り値**: `boolean` - 渡された値そのままの状態で SemVer として妥当な場合は `true`、そうでない場合は `false`。

```typescript
console.log(CompareVersions.isValidSemVer('1.2.3'));   // true
console.log(CompareVersions.isValidSemVer('v1.2.3'));  // true（先頭の "v" と空白のみ許容される）
console.log(CompareVersions.isValidSemVer('1.2'));     // false（補正(coerce)が必要なため対象外）
console.log(CompareVersions.isValidSemVer(null));      // false
```

### `CompareOptions` オプション型

比較の動作をカスタマイズするためのオプション型です。

```typescript
interface CompareOptions {
  /**
   * バージョン判定の基準を緩め、厳密な SemVer 形式ではない文字列も許容します。
   * デフォルトは `false` です。
   */
  loose?: boolean;

  /**
   * 比較の際、プレリリース版（alpha, beta, rc など）を含めて評価するかどうかを指定します。
   * デフォルトは `false` です。
   */
  includePrerelease?: boolean;
}
```

## 動作仕様

### 1. バージョン正規化処理

`CompareVersions` は、入力されたバージョンに対して以下の4ステップからなる正規化処理を適用します（ステップ2〜4は `node-semver` が提供する `clean`/`coerce`/`valid` 関数をそのまま呼び出しています）。これにより、表記の揺らぎや不完全な入力に対しても、意図した比較結果を得ることができます。

1. **文字列キャスト:** 入力値を `String()` を通して明示的に文字列へ変換します（`number` 型入力を許容するため）。
2. **クリーンアップ (`clean`):** 前後の余分なスペースや、先頭の `"v"` または `"V"` などのプレフィックスを取り除きます。
3. **補正 (`coerce`):** `"1"` や `"1.2"`、`"1.2.3.4"` のような不完全・非標準的な入力を、SemVer 準拠の形式（例: `"1.0.0"`, `"1.2.0"`, `"1.2.3"`）に補正します。
4. **構文検証 (`valid`):** 最終的な文字列が Semantic Versioning 仕様を満たしているか検証し、適合した文字列のみを内部の比較エンジンに渡します。

この処理が適用されるのは `gt` / `gte` / `lt` / `lte` / `eq` のみです。

### 2. isValidSemVer の判定処理

`isValidSemVer` は、上記ステップ2・3を意図的にスキップします。入力値を文字列にキャストした後、`clean()` や `coerce()` を呼び出さずに直接 `semver.valid()` に渡します。

これにより、`semver.valid()` 自身が行う空白除去・先頭 `"v"` の除去を除いて、渡された値そのものを判定します。「このバージョン自体が妥当か」を判定するためであり、「補正すれば妥当なバージョンになるか」を判定するものではありません。そのため `"1.2"` や `"2"` のような値は、上記の比較メソッドでは（補正の結果）有効と判定されるのに対し、こちらでは不正と判定されます。`isValidSemVer` は例外をスローしません。`string`/`number` いずれでもない型や `null`、`undefined` は単に `false` を返します。

## 例外（エラー）ハンドリング

入力されたバージョンのいずれかが、正規化処理を通しても有効な SemVer 形式として解釈できなかった場合、本ユーティリティは `Error` をスローします。これにより、不正なフォーマットによる予期しない比較結果の返却を防ぎ、不具合を早期に検知できます。

```typescript
try {
  // 不正なフォーマットの文字列を比較しようとした場合
  CompareVersions.gt('invalid-version-text', '1.0.0');
} catch (error) {
  console.error(error.message);
  // 出力:
  // "Invalid version format detected. v1: "invalid-version-text", v2: "1.0.0" must be valid Semantic Versioning format."
}
```

呼び出し側では、入力値の信頼性が保証できない場合に備え、上記のように `try...catch` ブロックで囲むか、事前にバリデーションを行うことを推奨します。

## 実行コンテキスト

このモジュールは純粋なロジック関数で構成されており、DOM 操作やブラウザ固有の API には依存していません。そのため、以下の環境での使用を想定しています。

- ✓ ブラウザ（メインスレッド）
- ✓ Web Worker / Service Worker
- ✓ Content Script / Background Script / Popup / Options ページ等の拡張機能コンテキスト全般
- ✓ Node.js

特定の実行環境で使用できないという制限はありません。

## 関連ドキュメント

- **[ComparatorUtils.ja.md](./ComparatorUtils.ja.md)**: `CompareVersions` の上に構築された、より直感的な比較ヘルパー（`isGreater`, `isLess`, `isEqual`, `isInRange` など）。
- **[Samples.ja.md](./Samples.ja.md)**: 基本的な比較から範囲判定、設定マイグレーション判定までの実践サンプル集。

## 依存関係

- **外部依存:**
	- `semver`（node-semver）: 本モジュールがラップする正規化（`clean`, `coerce`）および比較（`gt`, `gte`, `lt`, `lte`, `eq`, `valid`）の実体を提供。

## 参考

- [Semantic Versioning](https://semver.org/)
- semver
	- [semver (npm)](https://www.npmjs.com/package/semver)
	- [node-semver (GitHub)](https://github.com/npm/node-semver)

## ライセンス

このプロジェクトは [MIT License](../../../../../../LICENSE.md) の下で公開されています。

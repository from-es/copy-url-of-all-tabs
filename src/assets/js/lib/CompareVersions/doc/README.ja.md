# CompareVersions

**Last Updated**: 2026-06-29

Semantic Versioning (SemVer) 形式のバージョン文字列を比較するためのユーティリティです。外部ライブラリである `node-semver` を内包し、アダプターパターンを用いて独自のインターフェースを公開することで、コードベース全体が特定の外部パッケージに直接依存することを防いでいます（疎結合化）。

## 概要

アプリケーションのアップデートや機能フラグの制御など、バージョン間の先後関係や等価性を判定する処理は多くの場面で必要になります。`CompareVersions` は、そうしたバージョン比較ロジックを行うためのユーティリティです。

このユーティリティは、シングルトンインスタンスとして設計されています。初期化処理や状態（ステート）管理を必要とせず、インポートしてすぐにバージョン比較を実行できます。

また、不完全なバージョン表記（例: `"1.2"` や `"v2"`）、前後の余分な空白、大文字のプレフィックスなどの様々な表記に対しても、内部の正規化処理によって SemVer 形式に補正した上で比較を行います。

## 主な機能

- **依存ライブラリのカプセル化:** アダプターパターンの採用により、`node-semver` への直接的な依存を本モジュール内部に限定し、将来的なライブラリの変更や仕様変更に伴う影響を低減。
- **明確な比較インターフェース:** `gt` （より大きい）, `gte` （以上）, `lt` （より小さい）, `lte` （以下）, `eq` （等しい） の5つの比較メソッドを提供。
- **自動正規化:** 比較実行前に、入力文字列に対してクリーンアップ（`clean`）と補正（`coerce`）を自動で適用し、表記の揺れによる比較エラーを抑制。
- **複数型のサポート:** 比較対象のバージョンとして `string` 型に加え、`number` 型（例: `2` や `1.5`）も指定可能。
- **オプションによる挙動制御:** `CompareOptions` を介して、`loose`（曖昧なバージョン判定の許容）や `includePrerelease`（比較におけるプレリリース版の包含）などのオプションを指定可能。
- **例外スローによるエラー検知:** 正規化後も有効な SemVer 形式として解釈できない入力に対しては、誤った結果を返さずに詳細なメッセージを含む例外（`Error`）をスロー。

## 基本的な使い方

以下に、基本的な使い方を示します。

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

`CompareVersions` シングルトンは、以下のメソッドを公開しています。すべての比較メソッドは共通の引数シグネチャを持ち、結果を `boolean` で返します。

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
- **`options?: CompareOptions`**: （オプショナル） 比較時の挙動を制御するオプションオブジェクト。
- **戻り値**: `boolean` - 比較条件を満たしている場合は `true`、そうでない場合は `false`。

---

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

## 高度な使い方

### バージョン正規化の仕組み

`CompareVersions` は、入力されたバージョンに対して以下の4ステップからなる正規化処理を適用します。これにより、表記の揺れや不完全な入力に対しても、意図した比較結果を得ることができます。

1. **文字列キャスト:** 入力値を `String()` を通して明示的に文字列へ変換します（`number` 型入力を許容するため）。
2. **クリーンアップ (`clean`):** 前後の余分なスペースや、先頭の `"v"` または `"V"` などのプレフィックスを取り除きます。
3. **補正 (`coerce`):** `"1"` や `"1.2"`、`"1.2.3.4"` のような不完全・非標準的な入力を、SemVer 準拠の形式（例: `"1.0.0"`, `"1.2.0"`, `"1.2.3"`）に補正します。
4. **構文検証 (`valid`):** 最終的な文字列が Semantic Versioning 仕様を満たしているか検証し、適合した文字列のみを内部の比較エンジンに渡します。

### 例外（エラー）ハンドリング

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

## ライセンス

このプロジェクトは [MIT License](../../../../../../LICENSE.md) の下で公開されています。

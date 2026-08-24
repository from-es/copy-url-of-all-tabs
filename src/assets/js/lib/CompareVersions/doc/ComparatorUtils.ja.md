# ComparatorUtils

**Last Updated**: 2026-08-24

`ComparatorUtils` は [`CompareVersions`](./CompareVersions.ja.md) の上に構築されたヘルパーで、`gt` / `gte` / `lt` / `lte` / `eq` を直接呼び出す代わりに、「より大きい/小さい」「範囲判定」「等しい」「妥当性検証」というより直感的な語彙でバージョン比較を行えるようにします。比較ロジック自体は一切持たず、すべて `CompareVersions` に委任しています。

## 概要

あるバージョンが他のバージョンより新しいか、あるいはサポート対象の範囲内に収まっているかを判定する処理は、バージョンごとの機能制御や依存関係の検証などで頻繁に登場します。`ComparatorUtils` は、そのような用途のために `CompareVersions` の上に直接構築された小さなメソッド群を提供します。

このユーティリティは、`CompareVersions` と同様に静的クラスとして設計されています。初期化処理を必要とせず、状態も一切持ちません。

## 主な機能

- **直感的なメソッド名:** `gt` / `gte` / `lt` / `lte` / `eq` を覚える代わりに、`isGreater` / `isLess` / `isEqual` / `isInRange` / `isValidSemVer` という名前で比較を行えます。
- **オプションによる境界値制御:** `isGreater` / `isLess` は `orEqual` オプションを、`isInRange` は `minInclusive` / `maxInclusive` オプションを受け付け、比較の境界値を含めるかどうかを制御できます。
- **範囲判定:** `isInRange` は、`{ minVersion, maxVersion }` の範囲内にバージョンが収まるかを判定します。最小値・最大値の境界値を含めるかどうかはそれぞれ独立して指定できます。
- **比較ロジックの委任:** すべての比較は `CompareVersions` に委任されており、本モジュール自体は比較ロジックを一切持ちません。
- **厳密なオプション検証:** すべてのオプションオブジェクトは、既知のキー集合と期待される型に照らして検証され、未知のキーや型不一致の値があれば即座に `Error` をスローします。

## 設計思想

- **委任のみで自体の比較ロジックを持たない:** `ComparatorUtils` は比較ロジックを一切持たず、すべて `CompareVersions` に委任します。これにより、両モジュール間で比較ロジックを手動で同期させる必要がありません。
- **静的クラスとしての公開:** 本モジュールは状態を持たないため、インスタンスそのものが不要です。すべてのメソッドを `static` にし、コンストラクタを `private` にすることで、誤って `new ComparatorUtils()` と記述した場合に型チェックの時点で検出できます。
- **別メソッドではなくオプションで境界値を制御:** 包含/非包含の組み合わせごとにメソッドを用意する代わりに、オプション（`orEqual`、`minInclusive`、`maxInclusive`）で境界値の取り扱いを制御し、公開メソッド数を小さく保っています。
- **オプション検証の即時失敗化:** すべてのオプションオブジェクトは、明示的な許容リストに照らして検証します。未知のキーや真偽値以外の値は、黙って無視されたり別の有効なオプションとして誤解釈されたりすることなく、即座に例外をスローします。

## 基本的な使い方

以下に、`ComparatorUtils` の基本的な使い方を示します。

### サンプルコード

```typescript
import { ComparatorUtils } from './CompareVersions/ComparatorUtils';

// 大小比較（境界値を含めるかどうかはオプションで指定）
console.log(ComparatorUtils.isGreater('2.0.0', '1.9.9'));                        // true（より大きい）
console.log(ComparatorUtils.isGreater('1.0.0', '1.0.0', { orEqual: true }));     // true（以上）
console.log(ComparatorUtils.isLess('1.0.0', '2.0.0'));                           // true（より小さい）

// 等しい
console.log(ComparatorUtils.isEqual('1.2.3', '1.2.3'));                          // true

// 範囲判定（最小値・最大値それぞれ独立に境界値を含めるか指定可能）
console.log(ComparatorUtils.isInRange(
  '1.5.0',
  { minVersion: '1.1.5', maxVersion: '2.0.0' },
  { minInclusive: true, maxInclusive: false }
));  // true（1.1.5 <= 1.5.0 < 2.0.0）

// 妥当性検証（CompareVersions.isValidSemVer と同じ判定）
console.log(ComparatorUtils.isValidSemVer('1.2.3'));  // true
console.log(ComparatorUtils.isValidSemVer('1.2'));    // false
```

## APIリファレンス

### `ComparatorUtils.isGreater(targetVersion, compareVersion, options)` / `ComparatorUtils.isLess(targetVersion, compareVersion, options)`

`targetVersion` が `compareVersion` より大きい（または小さい）かを判定します。

- **`targetVersion: VersionString`**: 判定対象のバージョン。
- **`compareVersion: VersionString`**: 比較基準のバージョン。
- **`options?: ComparatorUtilsOptions`**: （オプショナル）`orEqual: true` で境界値を含めます（`isGreater` は `>=`、`isLess` は `<=` になります）。`CompareOptions` の `loose` / `includePrerelease` も指定可能です。
- **戻り値**: `boolean` - 判定結果。
- **スローされるエラー**: `Error` - いずれかのバージョンが有効な SemVer でない場合、または `options` が不正な場合。

### `ComparatorUtils.isEqual(targetVersion, compareVersion, options)`

`targetVersion` と `compareVersion` が等しいかを判定します。

- **`targetVersion: VersionString`**: 判定対象のバージョン。
- **`compareVersion: VersionString`**: 比較基準のバージョン。
- **`options?: CompareOptions`**: （オプショナル）`loose` / `includePrerelease`。
- **戻り値**: `boolean` - 判定結果。
- **スローされるエラー**: `Error` - いずれかのバージョンが有効な SemVer でない場合、または `options` が不正な場合。

### `ComparatorUtils.isInRange(targetVersion, rangeVersion, options)`

`targetVersion` が `{ minVersion, maxVersion }` の範囲内にあるかを判定します。

- **`targetVersion: VersionString`**: 判定対象のバージョン。
- **`rangeVersion: RangeVersion`**: `{ minVersion, maxVersion }`。
- **`options?: RangeComparatorOptions`**: （オプショナル）`minInclusive`（デフォルト `true`）と `maxInclusive`（デフォルト `true`）で、各境界値を含めるかを制御します。`loose` / `includePrerelease` も指定可能です。
- **戻り値**: `boolean` - 判定結果。
- **スローされるエラー**: `Error` - いずれかのバージョンが有効な SemVer でない場合、または `options` が不正な場合。

### `ComparatorUtils.isValidSemVer(version)`

[`CompareVersions.isValidSemVer`](./CompareVersions.ja.md#compareversionsisvalidsemverversion) と同一の挙動で、そのまま委任しています。

- **`version: unknown`**: 検証対象の値。
- **戻り値**: `boolean` - 渡された値そのままの状態で SemVer として妥当な場合は `true`、そうでない場合は `false`。

## 動作仕様

### 1. isGreater / isLess の境界判定処理

両メソッドとも `options` を検証した後、`orEqual` によって分岐します。`orEqual` が `true` の場合は境界値を含む比較（`gte`/`lte`）を、それ以外は厳密な比較（`gt`/`lt`）を使用します。いずれの分岐も `CompareVersions` に委任します。

### 2. isInRange の範囲判定処理

`isInRange` は、最小値と最大値の境界をそれぞれ独立に判定します。`minInclusive`（デフォルト `true`）は下限の判定に `gte`/`gt` を、`maxInclusive`（デフォルト `true`）は上限の判定に `lte`/`lt` を選択します。両方の条件を満たした場合のみ `true` を返します。

### 3. オプション検証処理

比較を実行する前に、渡されたオプションオブジェクトを以下の順序で検査します。

1. 値がプレーンオブジェクトまたは `undefined` であること。
2. 存在する各キーが、そのメソッドで既知のキー集合に含まれていること。
3. 存在する真偽型の既知キーが、実際に `boolean` であること。

いずれかの検査に失敗した時点で `Error` をスローし、比較は実行されません。

## 例外（エラー）ハンドリング

- **不正なバージョン形式:** `targetVersion`、`compareVersion`、`rangeVersion.minVersion`、`rangeVersion.maxVersion` のいずれかが（`CompareVersions` の正規化を経ても）有効な SemVer でない場合、内部で呼び出す `CompareVersions` 側から `Error` がスローされます。
- **不正なオプション:** オプションオブジェクトに未知のキーや、真偽値であるべきオプションに真偽値以外の値が渡された場合、比較を実行する前に `Error` がスローされます。詳細は上記の[オプション検証処理](#3-オプション検証処理)を参照。

```typescript
ComparatorUtils.isInRange('1.5.0', { minVersion: '1.0.0', maxVersion: '2.0.0' }, { maxVesrsion: true } as any);
// スローされる例外: Invalid RangeComparatorOptions detected. Unknown option(s): maxVesrsion
```

## 実行コンテキスト

このモジュールは純粋なロジック関数で構成されており、DOM 操作やブラウザ固有の API には依存していません。そのため、以下の環境での使用を想定しています。

- ✓ ブラウザ（メインスレッド）
- ✓ Web Worker / Service Worker
- ✓ Content Script / Background Script / Popup / Options ページ等の拡張機能コンテキスト全般
- ✓ Node.js

特定の実行環境で使用できないという制限はありません。

## 関連ドキュメント

- **[CompareVersions.ja.md](./CompareVersions.ja.md)**: コアのバージョン比較メソッド（`gt`, `gte`, `lt`, `lte`, `eq`）および妥当性検証（`isValidSemVer`）の仕様。
- **[Samples.ja.md](./Samples.ja.md)**: 基本的な比較から範囲判定、設定マイグレーション判定までの実践サンプル集。

## 依存関係

- **内部依存:**
	- `./index`（`CompareVersions`）: すべての比較・妥当性検証で使用。`ComparatorUtils` 自体は比較ロジックを一切持ちません。

## ライセンス

このプロジェクトは [MIT License](../../../../../../LICENSE.md) の下で公開されています。

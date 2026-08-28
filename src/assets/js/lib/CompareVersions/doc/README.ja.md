# CompareVersions ライブラリ

**最終更新日:** 2026-08-24

## 概要

`CompareVersions` は、Semantic Versioning (SemVer) 形式のバージョン文字列を比較するためのライブラリです。

外部ライブラリである `node-semver` を内包し、アダプターパターンを用いて独自のインターフェースを公開することで、コードベース全体が特定の外部パッケージに直接依存することを防いでいます（疎結合化）。

また、本ライブラリの上に構築された `ComparatorUtils` により、直感的な語彙（`isGreater`, `isLess`, `isInRange` など）による比較や柔軟な境界値制御も提供します。

## 主な機能

1. **依存ライブラリのカプセル化 (Adapter Pattern):**
	- `node-semver` への直接依存を内部の `Implementation` に限定し、将来的なライブラリ変更に伴う影響を最小化します。
2. **自動正規化 (Auto Normalization):**
	- 前後の空白除去（`clean`）や不完全なバージョン（例: `"1.2"` や `"v2"`）の補正（`coerce`）を自動で行い、表記の揺らぎを吸収します。
3. **直感的なユーティリティ (ComparatorUtils):**
	- `isGreater`, `isLess`, `isEqual`, `isInRange` といった直感的なメソッド名と、`orEqual`, `minInclusive`, `maxInclusive` による柔軟な境界値制御を提供します。
4. **厳密な妥当性検証 (isValidSemVer):**
	- 比較用の自動補正を行わず、渡された値そのものが SemVer 形式として妥当であるかを検証します。
5. **厳格なオプション検証 (Fail-Fast):**
	- 未知のキーや不正な型のオプションが渡された場合、即座に例外をスローして設定ミスを早期に検出します。
6. **複数型のサポート:**
	- バージョン入力として `string` 型に加えて `number` 型（例: `2` や `1.5`）もサポートします。

## ドキュメント一覧

- **動作仕様**
	- [CompareVersions.ja.md](./CompareVersions.ja.md): コアのバージョン比較メソッド（`gt`, `gte`, `lt`, `lte`, `eq`）および厳密な妥当性検証（`isValidSemVer`）の仕様。
	- [ComparatorUtils.ja.md](./ComparatorUtils.ja.md): 直感的な比較ヘルパー（`isGreater`, `isLess`, `isEqual`, `isInRange`）と境界値制御オプションの仕様。
- **実装ガイド**
	- [Samples.ja.md](./Samples.ja.md): 基本的な比較から範囲判定、設定マイグレーション判定、エラーハンドリングまでの実装サンプル集。

## ディレクトリ構成とインポート関係

本ライブラリは以下のディレクトリ構成となっています。

```text
CompareVersions/
├── index.ts           (CompareVersions 本体)
├── ComparatorUtils.ts (ヘルパー)
└── doc/
    ├── README.ja.md          (このファイル: 目次ポータル)
    ├── README.md             (目次ポータル: 英語版)
    ├── CompareVersions.ja.md (CompareVersions 動作仕様)
    ├── CompareVersions.md    (CompareVersions 動作仕様: 英語版)
    ├── ComparatorUtils.ja.md (ComparatorUtils 動作仕様)
    ├── ComparatorUtils.md    (ComparatorUtils 動作仕様: 英語版)
    ├── Samples.ja.md         (実装サンプル集)
    └── Samples.md            (実装サンプル集: 英語版)
```

`ComparatorUtils.ts` は `index.ts` から `CompareVersions` をインポートして呼び出しを行っており、独自の比較ロジックは持ちません。

## ライセンス

このプロジェクトは [MIT License](../../../../../../LICENSE.md) の下で公開されています。

# SequenceProcessor ライブラリ

**最終更新日:** 2026年8月27日

## 概要

`SequenceProcessor` は、データオブジェクトに対して一連の処理（ルール）を順番に適用するための汎用パイプラインライブラリです。

データの変換、状態の更新、マイグレーション、あるいは段階的なバリデーションなど、複数の独立したロジックを特定の順序で実行し、その過程でのエラーハンドリングや実行条件の制御を一元管理します。

型安全なジェネリクス (`T`, `C`) を採用しており、あらゆるデータ構造と実行コンテキストに対応可能な柔軟かつプラットフォーム非依存の設計となっています。

## 主な機能

1. **シーケンシャルな実行:**
	- 登録されたルールを `order`（実行順序）に従って順番に適用します。
2. **軽量な実行制御 (`spec.enabled`):**
	- ルール単位の有効/無効切り替えをシンプルに保ち、ドメイン固有の条件判定は純粋述語関数である `condition` 関数へ委譲します。
3. **一元化されたパイプラインエラー制御 (`onError`):**
	- `"abort"`（初期スナップショットへの完全ロールバック）または `"continue"`（失敗ルールの変更を破棄して後続を継続）を選択し、パイプライン全体の挙動を明瞭に管理します。
4. **コンテキストの注入:**
	- すべてのルールに対し、共通の「コンテキスト (C)」を渡すことができ、環境情報や初期デフォルト値、外部状態を参照した処理が可能です。
5. **不変性の保護とトランザクショナルな安全性:**
	- 条件判定と実行フェーズをディープクローンで隔離し、意図しないデータ破壊を防ぐとともに確実なロールバックを実現します。

## ドキュメント一覧

- **動作仕様**
	- [SequenceProcessor.ja.md](./SequenceProcessor.ja.md): コアロジック、実行プロセス、`onError` 動作マトリクス、設定オプションについて。
	- [SequenceRule.ja.md](./SequenceRule.ja.md): ルールの構造（meta, spec, process）、二択原則、推奨ディレクトリ構成について。
	- [loadRules.ja.md](./loadRules.ja.md): ルールローダーユーティリティの仕様とバリデーションについて。
- **実装ガイド**
	- [Samples.ja.md](./Samples.ja.md): 基本的なデータ変換からエラーハンドリング、多段階バリデーションまでの実装サンプル集。

## ディレクトリ構成とインポート関係

本アプリケーションでは、`app/SequenceProcessor/` 配下をドメイン（機能）単位でカプセル化する Feature-based 構成を採用しています。

```text
src/
└── assets/
    └── js/
        ├── app/
        │   └── SequenceProcessor/
        │       ├── config/
        │       │   ├── rules/
        │       │   │   ├── index.ts             (loadRules による設定ルールの集約)
        │       │   │   ├── migrate/
        │       │   │   │   └── v1.rules.ts      (マイグレーションルール群)
        │       │   │   └── patch/
        │       │   │       └── preSaveCorrections.rules.ts
        │       │   ├── context.ts               (createMigrationContext)
        │       │   ├── types.ts                 (MigrationContext)
        │       │   └── utils/
        │       │       └── configVersion.ts     (設定バージョン比較ヘルパー)
        │       └── index.ts                     (アプリ側 SequenceProcessor の公開エントリ)
        └── lib/
            ├── CloneObject.ts
            └── SequenceProcessor/
                ├── index.ts                     (ライブラリ本体: SequenceProcessor クラス)
                ├── loadRules.ts                 (ルールローダーおよび検証)
                └── types.ts                     (コア型定義)
```

## ライセンス

このプロジェクトは [MIT License](../../../../../../LICENSE.md) の下で公開されています。

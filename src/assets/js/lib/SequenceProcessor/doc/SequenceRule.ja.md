# SequenceRule 動作仕様

**最終更新日:** 2026年8月27日

## 概要

`SequenceRule<T, C>` は、`SequenceProcessor` で実行される個々の処理ステップを定義するオブジェクトです。処理ロジック、メタ情報、および実行制御を一箇所にカプセル化します。

## ルールの構造

```typescript
type SequenceRule<T, C> = {
	// メタ情報。表示、エラーレポート、デバッグに使用
	meta: SequenceRuleMeta;
	// 実行制御。ルールの有効/無効フラグ
	spec?: SequenceRuleSpec;
	// 実際の処理ロジック
	process: {
		condition: (arg: SequenceRuleArgument<T, C>) => Promise<boolean> | boolean;
		execute  : (arg: SequenceRuleArgument<T, C>) => Promise<T> | T;
	};
	// 適用順序
	order?: number;
};
```

### `meta` (必須: `SequenceRuleMeta`)

開発者や各種ツールがルールの目的や履歴を理解するための情報です。
- `name`: ルールの簡潔で判りやすい名称。
  - **命名規則:** 単語間に半角スペースを入れた自然な英語表記（例: `"Rename Old Property"`, `"Add Method Label Default"`）を使用します。文字数は **50文字以内** を推奨します。
- `description.reason`: なぜこの処理が必要か（理由）。
- `description.target`: 何を変更するか（対象プロパティ・対象構造）。
- `description.action`: どのような処理を行うか（操作内容）。
- `author` (任意): ルールの作成者。
- `authored` (任意): 作成日（YYYY-MM-DD 形式）。
- `version` (任意): ルール自体のセマンティックバージョン。

### `spec` (任意: `SequenceRuleSpec`)

ルールの実行制御を指定します。
- `enabled`: `false` に設定すると、`SequenceProcessor.shouldExecute()` によりルールは完全にスキップされます（省略時は `true`（有効）として扱われます）。

> [!NOTE]
> 環境情報やバージョン判定（旧仕様の `spec.lifecycle` や `spec.platforms`）は、ルールの `condition` 判定内またはアプリ層のドメイン特化ヘルパー関数へ委譲されました。これにより、コアライブラリ側のルール構造は極めて軽量かつ汎用的な設計を維持しています。

### `process` (必須)

評価と変換のコアロジックを格納します。いずれのメソッドも `{ data, context }` を含んだ `SequenceRuleArgument<T, C>` オブジェクトを受け取ります。

- `condition`: 純粋述語関数。`true` を返した場合のみ `execute` が実行されます。
  - 処理中データのディープクローンを受け取るため、`condition` 内での変更が後続の処理に影響することはありません。
- `execute`: データを加工し、新しいデータオブジェクト `T` を返します。

### ルール実装における二択原則

ルールの実行結果は、以下の二択を厳格に守って実装してください。
1. **成功:** 変換後のデータ `T` を返す。
2. **例外発生:** 明示的な例外を投げる (`throw new Error(...)`)。

曖昧なフォールバック値の返却や、重大な不整合の握りつぶしなど、成否がグレーな処理は禁止します。

---

## 推奨ディレクトリ構成（Feature-based）

複数のデータドメイン（設定、HTML/DOM、テキスト、メディア等）を扱うアプリケーションでルールを整理する場合、`app/SequenceProcessor/` 配下を**機能・ドメイン単位でカプセル化する Feature-based 構成**の採用を推奨します。

```text
src/assets/js/app/SequenceProcessor/
├── config/                      // 【ドメイン1: 設定マイグレーションおよび補正】
│   ├── rules/
│   │   ├── migrate/
│   │   │   └── v1.rules.ts
│   │   ├── patch/
│   │   │   └── preSaveCorrections.rules.ts
│   │   └── index.ts             // config ドメインルールの集約エクスポート
│   ├── context.ts               // ドメイン固有コンテキスト生成 (createMigrationContext)
│   ├── types.ts                 // MigrationContext 等の型定義
│   └── utils/                   // ドメイン専用ヘルパー (configVersion.ts 等)
│       └── configVersion.ts
│
├── dom/                         // 【ドメイン2: 将来のHTML/DOM変換処理（例）】
│   ├── rules/
│   ├── types.ts
│   └── utils/
│
├── shared/                      // 【全ドメイン横断の共通ユーティリティ（必要な場合のみ）】
│   ├── types.ts
│   └── utils/
│
└── index.ts                     // app/SequenceProcessor 全体の公開エントリ
```

### アーキテクチャ上のメリット

1. **ドメインの完全な隔離:** 対象データ型（例: `Config`）に特化したルール・コンテキスト・ヘルパーが該当サブディレクトリ内に閉じられます。
2. **ボイラープレートの削減:** ドメイン専用ヘルパー（例: 設定データのバージョン判定を行う `configVersion.ts`）により、`condition` 内での冗長なプロパティ抽出やバリデーション記述が不要になります。
3. **拡張性:** 新たなドメイン（DOM 解析、テキスト書式化など）を追加する際も、既存ドメインやコアライブラリに手を加えることなく安全に拡張できます。

---

## 実装サンプル

以下は、設定オブジェクト内の古いプロパティ名を新しいプロパティ名に移行する標準的なルールの例です。

```typescript
import { cloneObject } from "@/assets/js/lib/CloneObject";
import type { SequenceRule } from "@/assets/js/lib/SequenceProcessor/types";
import type { Config, MigrationContext } from "./types";

export const rules: SequenceRule<Config, MigrationContext>[] = [
	{
		meta: {
			name    : "Rename Old Property",
			author  : "From E",
			description: {
				reason: "設定名の明確化のため、oldProp を newProp にリネームする",
				target: "config.newProp",
				action: "oldProp が存在する場合、その値を newProp に移し替えて oldProp を削除する"
			},
			authored: "2026-06-17",
			version : "1.0.0"
		},
		spec: {
			enabled: true
		},
		order: 10,
		process: {
			condition: ({ data }) => {
				return Object.hasOwn(data, "oldProp");
			},
			execute: ({ data }) => {
				const nextData = cloneObject(data);
				nextData.newProp = nextData.oldProp;
				delete nextData.oldProp;
				return nextData;
			}
		}
	}
];
```

---

This project is licensed under the MIT license. Please read the [LICENSE file](../../../../../../LICENSE.md "LICENSE file") for more information.

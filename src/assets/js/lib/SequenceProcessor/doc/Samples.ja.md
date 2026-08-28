# SequenceProcessor 実装サンプル集

**最終更新日:** 2026年8月27日

本ドキュメントでは、`SequenceProcessor` を使用した様々なユースケースの実装サンプルを紹介します。

## 1. 基本的なデータ変換

最もシンプルな、データのプロパティを変換する例です。

```typescript
import { SequenceProcessor } from "@/assets/js/lib/SequenceProcessor";
import { cloneObject } from "@/assets/js/lib/CloneObject";
import type { SequenceRule } from "@/assets/js/lib/SequenceProcessor/types";

type UserData   = { name: string; age: number; };
type AppContext = { timestamp: number; };

const rules: SequenceRule<UserData, AppContext>[] = [
	{
		meta: {
			name       : "Uppercase Name",
			description: { reason: "表示統一のため", target: "name", action: "名前を大文字にする" }
		},
		process: {
			condition: ({ data }) => data.name !== data.name.toUpperCase(),
			execute  : ({ data }) => {
				const next = cloneObject(data);
				next.name = next.name.toUpperCase();
				return next;
			}
		}
	}
];

const processor = new SequenceProcessor<UserData, AppContext>(rules);
const result = await processor.process({ name: "alice", age: 20 }, { timestamp: Date.now() });
console.log(result.data.name); // "ALICE"
```

## 2. プラットフォーム・バージョン依存の処理

実行環境やデータのバージョンに応じて処理を切り替える例です。

### 注意事項

`SequenceProcessor` コアライブラリ自身はプラットフォーム非依存です。環境判定やバージョン比較は、`condition` 内またはドメイン特化ヘルパー（`configVersion.ts` 等）を用いて行い、必要な環境情報は `context` を通じて渡します。

### ルール定義の例

```typescript
import { isConfigVersionLess } from "@/assets/js/app/SequenceProcessor/config/utils/configVersion";
import type { SequenceRule } from "@/assets/js/lib/SequenceProcessor/types";
import type { Config, MigrationContext } from "@/assets/js/app/SequenceProcessor/config/types";

const rules: SequenceRule<Config, MigrationContext>[] = [
	{
		meta: {
			name       : "Apply Version Patch",
			description: { reason: "1.5.0 未満の設定スキーマを更新", target: "config", action: "パッチフラグを付与" }
		},
		process: {
			// バージョン判定は condition 内でドメインヘルパーに委譲
			condition: ({ data }) => isConfigVersionLess(data, "1.5.0", { fallbackVersion: "1.0.0" }),
			execute  : ({ data }) => {
				const next = cloneObject(data);
				next.patchApplied = true;
				return next;
			}
		}
	}
];
```

## 3. エラーハンドリングとパイプライン方針 (`onError`)

エラー発生時に `onError: "abort"`（デフォルト）または `onError: "continue"` を指定してパイプラインの挙動を制御する例です。

```typescript
import { SequenceProcessor } from "@/assets/js/lib/SequenceProcessor";
import type { SequenceRule } from "@/assets/js/lib/SequenceProcessor/types";

type Data = { count: number; step1?: boolean; step2?: boolean; };

const rules: SequenceRule<Data, void>[] = [
	{
		meta: { name: "Step One", description: { reason: "初段ステップ" } },
		process: {
			condition: () => true,
			execute: ({ data }) => ({ ...data, step1: true })
		}
	},
	{
		meta: { name: "Failing Step", description: { reason: "例外を投げるステップ" } },
		process: {
			condition: () => true,
			execute: () => { throw new Error("予期せぬエラーが発生"); }
		}
	},
	{
		meta: { name: "Step Three", description: { reason: "後続ステップ" } },
		process: {
			condition: () => true,
			execute: ({ data }) => ({ ...data, step2: true })
		}
	}
];

const processor = new SequenceProcessor(rules);

// パターンA: "abort"（デフォルト） -> 初期データに完全ロールバック、status は "failed"
const abortResult = await processor.process({ count: 1 }, undefined, { onError: "abort" });
console.log(abortResult.status); // "failed"
console.log(abortResult.data);   // { count: 1 } (初期スナップショット)

// パターンB: "continue" -> 失敗ステップを破棄し、Step 1 と Step 3 を適用、status は "partial_success"
const continueResult = await processor.process({ count: 1 }, undefined, { onError: "continue" });
console.log(continueResult.status); // "partial_success"
console.log(continueResult.data);   // { count: 1, step1: true, step2: true }
```

## 4. `loadRules` と `import.meta.glob` によるルールの一括読み込み

ディレクトリ内の複数のルールファイルを自動的に読み込んで検証する推奨パターンです。

```typescript
// app/SequenceProcessor/config/rules/index.ts
import { loadRules } from "@/assets/js/lib/SequenceProcessor/loadRules";
import type { Config, MigrationContext } from "../types";

// ディレクトリ内の *.rules.ts をすべて同期的にインポート
const modules = import.meta.glob("./**/*.rules.ts", { eager: true });
export const allRules = loadRules<Config, MigrationContext>(modules);

// main.ts
import { SequenceProcessor } from "@/assets/js/lib/SequenceProcessor";
import { allRules } from "@/assets/js/app/SequenceProcessor/config/rules";

const processor = new SequenceProcessor(allRules);
const result = await processor.process(currentConfig, migrationContext, { onError: "continue" });
```

## 5. 多段階バリデーションとしての利用

変換ではなく、データの整合性チェックのパイプラインとして利用する例です。

```typescript
import { SequenceProcessor } from "@/assets/js/lib/SequenceProcessor";
import type { SequenceRule } from "@/assets/js/lib/SequenceProcessor/types";

type FormState = { email: string; acceptedTerms: boolean; };

const rules: SequenceRule<FormState, void>[] = [
	{
		meta: { name: "Check Email", description: { reason: "形式チェック" } },
		process: {
			condition: ({ data }) => !data.email.includes("@"),
			execute  : () => { throw new Error("Invalid Email"); }
		}
	},
	{
		meta: { name: "Check Terms", description: { reason: "規約同意チェック" } },
		process: {
			condition: ({ data }) => !data.acceptedTerms,
			execute  : () => { throw new Error("Terms not accepted"); }
		}
	}
];

const processor = new SequenceProcessor(rules);

// onError: "continue" にすることで、途中で停止せず全バリデーションエラーを収集
const result = await processor.process({ email: "invalid", acceptedTerms: false }, undefined, { onError: "continue" });
if (result.status === "partial_success") {
	console.log("Validation errors:", result.errors.map(e => e.error.message));
	// 出力例: ["Invalid Email", "Terms not accepted"]
}
```

## 6. 動作確認・検証用サンプルルールセット

ライブラリの基本動作（プロパティの追加、削除、書き換え、移動、および条件によるスキップ）を検証するためのサンプルルールセットです。同期、非同期、およびそれらの混在パターンの3種類を提供しています。

**注意:** これら3つのパターン（同期、非同期、混在）は、内部の非同期解決制御（シリアライズ実行）により、**動作仕様および最終的なオブジェクトの処理結果がすべて完全に同じになること**が保証されています。

これらは `doc/code/` 配下（`syncRules.ts`, `asyncRules.ts`, `mixedRules.ts`）に定義されています。

### ルールセットのインポートと実行例

```typescript
import { SequenceProcessor } from "@/assets/js/lib/SequenceProcessor";
import { syncRules } from "@/assets/js/lib/SequenceProcessor/doc/code/syncRules";

const processor = new SequenceProcessor(syncRules);

const testData = {
	status     : "initial",
	toBeDeleted: "existing_value",
	oldLocation: "data_to_move"
};

const result = await processor.process(testData);

console.log(result.data);
/*
期待される出力例:
{
	status     : "updated",      // Rewrite成功
	addedProp  : "sync_value",   // Add成功
	newLocation: "data_to_move"  // Move成功
	// toBeDeleted... は削除済み
	// skippedProp... は存在しない (spec.enabled: false によりSkip成功)
}
*/
```

---

This project is licensed under the MIT license. Please read the [LICENSE file](../../../../../../LICENSE.md "LICENSE file") for more information.

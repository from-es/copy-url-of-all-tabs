# CompareVersions 実装サンプル集

**最終更新日:** 2026年8月23日

本ドキュメントでは、`CompareVersions` および `ComparatorUtils` を使用した様々なユースケースの実装サンプルを紹介します。

---

## 1. 基本的な比較操作

`CompareVersions` を使用した標準的な比較操作です。

```typescript
import { CompareVersions } from "./CompareVersions";

// 大小比較
console.log(CompareVersions.gt("2.0.0", "1.9.9"));  // true:  2.0.0 > 1.9.9
console.log(CompareVersions.gte("1.0.0", "1.0.0")); // true:  1.0.0 >= 1.0.0
console.log(CompareVersions.lt("1.0.0", "2.0.0"));  // true:  1.0.0 < 2.0.0
console.log(CompareVersions.lte("1.5.0", "1.5.0")); // true:  1.5.0 <= 1.5.0

// 等価比較
console.log(CompareVersions.eq("1.2.3", "1.2.3"));  // true:  1.2.3 === 1.2.3
console.log(CompareVersions.eq("1.0.0", "2.0.0"));  // false: 1.0.0 !== 2.0.0
```

---

## 2. 直感的な比較と境界値制御 (`ComparatorUtils`)

`ComparatorUtils` は、`isGreater` / `isLess` / `isEqual` といった直感的なメソッド名で比較を行えます。`orEqual` オプションで境界値を含むかどうかを指定できます。

```typescript
import { ComparatorUtils } from "./CompareVersions/ComparatorUtils";

// より大きい / より小さい（デフォルト: 境界値を含まない strict 比較）
console.log(ComparatorUtils.isGreater("2.0.0", "1.9.9")); // true  (> 1.9.9)
console.log(ComparatorUtils.isGreater("1.0.0", "1.0.0")); // false (> 1.0.0)
console.log(ComparatorUtils.isLess("1.0.0", "2.0.0"));    // true  (< 2.0.0)

// 以上 / 以下（orEqual: true を指定して境界値を含む）
console.log(ComparatorUtils.isGreater("1.0.0", "1.0.0", { orEqual: true })); // true (>= 1.0.0)
console.log(ComparatorUtils.isLess("1.0.0", "1.0.0", { orEqual: true }));    // true (<= 1.0.0)

// 等しい
console.log(ComparatorUtils.isEqual("1.2.3", "1.2.3")); // true
```

---

## 3. 範囲判定 (`isInRange`)

`ComparatorUtils.isInRange` を使用すると、バージョンが指定した範囲内に収まっているかを判定できます。

```typescript
import { ComparatorUtils } from "./CompareVersions/ComparatorUtils";

const range = {
	minVersion: "1.0.0",
	maxVersion: "2.0.0"
};

// 1. デフォルト: 最小値・最大値ともに含む（min <= target <= max）
console.log(ComparatorUtils.isInRange("1.0.0", range)); // true
console.log(ComparatorUtils.isInRange("1.5.0", range)); // true
console.log(ComparatorUtils.isInRange("2.0.0", range)); // true
console.log(ComparatorUtils.isInRange("2.0.1", range)); // false

// 2. 境界値の個別指定（min <= target < max など）
console.log(ComparatorUtils.isInRange("1.0.0", range, { minInclusive: true, maxInclusive: false })); // true
console.log(ComparatorUtils.isInRange("2.0.0", range, { minInclusive: true, maxInclusive: false })); // false

// 3. 両端を除外（min < target < max）
console.log(ComparatorUtils.isInRange("1.0.0", range, { minInclusive: false, maxInclusive: false })); // false
console.log(ComparatorUtils.isInRange("1.5.0", range, { minInclusive: false, maxInclusive: false })); // true
```

---

## 4. 自動正規化と補正

比較メソッド（`gt`, `gte`, `lt`, `lte`, `eq` および `ComparatorUtils` の各メソッド）は、比較前に入力値を自動で正規化・補正します。

```typescript
import { CompareVersions } from "./CompareVersions";

// 1. 前後の空白除去
console.log(CompareVersions.eq("  1.0.0  ", "1.0.0")); // true

// 2. "v" プレフィックスの自動処理
console.log(CompareVersions.eq("v1.0.0", "1.0.0"));   // true
console.log(CompareVersions.gt("v2.0.0", "1.9.9"));   // true

// 3. 不完全なバージョンの自動補完（coerce）
console.log(CompareVersions.eq("1", "1.0.0"));        // true（"1.0.0" に補完）
console.log(CompareVersions.eq("1.2", "1.2.0"));      // true（"1.2.0" に補完）
console.log(CompareVersions.lt("1.2", "1.2.1"));      // true（1.2.0 < 1.2.1）

// 4. number 型の直接指定
console.log(CompareVersions.gte(2, "1.9.0"));         // true（2.0.0 >= 1.9.0）
console.log(CompareVersions.eq(1.5, "1.5.0"));        // true（1.5.0 === 1.5.0）
```

---

## 5. 厳密な妥当性検証 (`isValidSemVer`)

`isValidSemVer` は、入力値が補正なしの状態で SemVer 形式として妥当であるかを判定します。例外はスローせず `boolean` を返します。

```typescript
import { CompareVersions } from "./CompareVersions";

// 有効な SemVer（true）
console.log(CompareVersions.isValidSemVer("1.0.0"));          // true
console.log(CompareVersions.isValidSemVer("v1.0.0"));         // true（先頭の "v" や空白は許容）
console.log(CompareVersions.isValidSemVer("1.2.3-alpha.1"));  // true（プレリリース識別子付き）

// 無効な形式（false）: 比較メソッドでは補正されるが、isValidSemVer では false となる
console.log(CompareVersions.isValidSemVer("1.2"));            // false（メジャー.マイナー.パッチの3桁が必要）
console.log(CompareVersions.isValidSemVer(2));                // false（number 型は SemVer 文字列ではない）
console.log(CompareVersions.isValidSemVer("invalid"));        // false
console.log(CompareVersions.isValidSemVer(null));             // false
console.log(CompareVersions.isValidSemVer(undefined));        // false
```

---

## 6. 実践的なユースケース

### ユースケース A: 拡張機能の設定マイグレーション判定

旧バージョンの設定データを現在のスキーマへ順次移行する処理の判定例です。

```typescript
import { ComparatorUtils } from "./CompareVersions/ComparatorUtils";

interface ConfigMigrationRule {
	targetRange: { minVersion: string; maxVersion: string; };
	migrate: (config: Record<string, unknown>) => Record<string, unknown>;
}

const migrationRules: ConfigMigrationRule[] = [
	{
		// v1.0.0 以上 v1.5.0 未満からの移行
		targetRange: { minVersion: "1.0.0", maxVersion: "1.5.0" },
		migrate: (config) => {
			config.newFeatureEnabled = true;
			return config;
		}
	},
	{
		// v1.5.0 以上 v2.0.0 未満からの移行
		targetRange: { minVersion: "1.5.0", maxVersion: "2.0.0" },
		migrate: (config) => {
			config.storageFormatVersion = 2;
			return config;
		}
	}
];

function applyMigrations(currentVersion: string, storedConfig: Record<string, unknown>): Record<string, unknown> {
	let config = { ...storedConfig };

	for (const rule of migrationRules) {
		const shouldApply = ComparatorUtils.isInRange(
			currentVersion,
			rule.targetRange,
			{ minInclusive: true, maxInclusive: false }
		);

		if (shouldApply) {
			config = rule.migrate(config);
		}
	}

	return config;
}
```

### ユースケース B: バージョン閾値に基づく機能フラグ制御

特定バージョン以降でのみ有効化する機能のゲート判定です。

```typescript
import { ComparatorUtils } from "./CompareVersions/ComparatorUtils";

function isFeatureAvailable(appVersion: string, requiredVersion: string): boolean {
	// requiredVersion 以上であれば有効
	return ComparatorUtils.isGreater(appVersion, requiredVersion, { orEqual: true });
}

const currentAppVersion = "1.24.0";

if (isFeatureAvailable(currentAppVersion, "1.20.0")) {
	console.log("新しいポップアップメニュー機能が利用可能です。");
}
```

---

## 7. エラーハンドリング

### 不正なバージョン形式の捕捉

比較メソッドに SemVer として解釈不可能な値が渡された場合、`Error` がスローされます。

```typescript
import { CompareVersions } from "./CompareVersions";

try {
	CompareVersions.gt("not-a-version", "1.0.0");
} catch (error) {
	if (error instanceof Error) {
		console.error("バージョン比較エラー:", error.message);
		// 出力: Invalid version format detected. v1: "not-a-version", v2: "1.0.0" must be valid Semantic Versioning format.
	}
}
```

### 不正なオプション指定の捕捉 (`ComparatorUtils`)

未知のキーや不正な型のオプションが渡された場合、比較前に即座に `Error` がスローされます。

```typescript
import { ComparatorUtils } from "./CompareVersions/ComparatorUtils";

try {
	// @ts-expect-error: タイポしたオプションキー
	ComparatorUtils.isGreater("2.0.0", "1.0.0", { orEqal: true });
} catch (error) {
	if (error instanceof Error) {
		console.error("オプション指定エラー:", error.message);
		// 出力: Invalid ComparatorUtilsOptions detected. Unknown option(s): orEqal
	}
}
```

---

## ライセンス

このプロジェクトは [MIT License](../../../../../../LICENSE.md) の下で公開されています。

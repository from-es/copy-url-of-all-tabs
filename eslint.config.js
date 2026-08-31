import js from "@eslint/js";
import json from "@eslint/json";
import globals from "globals";
import tseslint from "typescript-eslint";
import svelte from "eslint-plugin-svelte";
import importX from "eslint-plugin-import-x";
import jsdoc from "eslint-plugin-jsdoc";

import markdownlint from "eslint-plugin-markdownlint";
import markdownlintParser from "eslint-plugin-markdownlint/parser.js";
import stylistic from "@stylistic/eslint-plugin";



/**
 * 連続空行の最大数
 */
const MULTIPLE_EMPTY_LINES_MAX = 3;

/**
 * Common rules regarding line endings and line breaks
 *
 * @type {import('eslint').Linter.RulesRecord}
 */
const lineBreakRules = {
	// 末尾に最低1つの改行を要求する
	"@stylistic/eol-last": [ "error", "always" ],

	// 末尾の連続空行は禁止(0)、コード途中は多くてもOK(Max: 3)にする
	"@stylistic/no-multiple-empty-lines": [ "error", { "max": MULTIPLE_EMPTY_LINES_MAX, "maxEOF": 0 } ],

	// 改行コード（LFに統一）
	"@stylistic/linebreak-style": [ "error", "unix" ]
};

/**
 * 改行・空行に関連するルール
 *
 * @type {FlatConfig[]}
 * */
const customRulesLineBreakRules = [
	//	HTML, CSS は .editorconfig で適用する為、こちらでは設定を行わない

	// / Markdown: markdownlint ルールを適用
	{
		files: [
			"**/*.md",
			"**/*.markdown"
		],
		languageOptions: {
			parser: markdownlintParser,
		},
		plugins: {
			markdownlint,
		},
		rules: {
			"markdownlint/md047": "error",                                             // MD047: ファイル末尾の単一改行を強制 (eol-last 相当)
			"markdownlint/md012": [ "error", { maximum: MULTIPLE_EMPTY_LINES_MAX } ],  // MD012: 連続空行の制限 (no-multiple-empty-lines 相当)
			"markdownlint/md009": "error",                                             // MD009: 行末の不要なスペース禁止
		}
	},

	// JavaScript/TypeScript/JSON: stylistic ルールを適用
	{
		files: [
			"**/*.js", "**/*.cjs", "**/*.mjs", "**/*.jsx",
			"**/*.ts", "**/*.tsx",
			"**/*.svelte", "**/*.svelte.js", "**/*.svelte.ts",
			"**/*.json"
		],
		ignores: [
			"package.json",       // espree で JSON をパースすると "Unexpected token" 等のエラーになる為、対象から除外
			"package-lock.json",  // 同上
		],
		plugins: {
			"@stylistic": stylistic,
		},
		rules: {
			...lineBreakRules
		}
	}
];

/**
 * プリセット設定配列のうち `files` が未指定のエントリにのみ、
 * デフォルトの対象ファイルパターンを補って返す。
 *
 * 背景: js.configs.recommended や svelte.configs.recommended 等の
 * プリセットには `files` を指定していないエントリが含まれることがあり、
 * flat config では `files` 未指定 = 全ファイル対象となってしまう。
 * これにより CSS/HTML/Markdown/JSON など非JS言語のファイルに対して
 * JS/Svelte 専用ルール（no-irregular-whitespace, svelte/comment-directive 等）が
 * 誤って適用され、パーサー/プロセッサ不整合によるクラッシュを引き起こす。
 * このユーティリティで、意図した範囲にのみ適用されるよう補正する。
 *
 * @param   {FlatConfig | FlatConfig[]} configs      - 補正対象のプリセット（単一 or 配列）
 * @param   {string[]}                  defaultFiles - files が無い場合に適用するパターン
 * @returns {FlatConfig[]}
 */
const restrictFiles = (configs, defaultFiles) => {
	const arr = Array.isArray(configs) ? configs : [ configs ];

	return arr.map((cfg) => (
		cfg.files ? cfg : { ...cfg, files: defaultFiles }
	));
};

/**
 * Common Rules for js/mjs//ts/Svelte files
 *
 * @type {FlatConfig}
 * */
const customRules = [
	{
		files: [
			"**/*.js",
			"**/*.mjs",
			"**/*.ts",
			"**/*.svelte",
			"**/*.svelte.js"
		],
		plugins: {
			"import-x": importX,
			jsdoc     : jsdoc
		},
		settings: {
			// Import 関連
			"import-x/internal-regex": "^@/",  // tsconfig.json で定義した "@/" エイリアスを "internal" グループとして識別する

			// jsdoc 関連
			"jsdoc": {
				"tagNamePreference": {
					"overview"    : "file",         // file に統一
					"fileoverview": "file",         // file に統一
					"constructor" : "class",        // class に統一
					"return"      : "returns",      // returns に統一
					"lastupdate"  : "lastModified", // lastModified に統一
					"exception"   : "throws",       // throws に統一
					"arg"         : "param",        // param に統一
					"argument"    : "param",        // param に統一
					"desc"        : "description",  // description に統一
					"const"       : "constant",     // constant に統一
					"prop"        : "property",     // property に統一
					"on"          : "listens",      // listens に統一
					"emits"       : "fires",        // fires に統一
					"func"        : "function",     // function に統一（クラス内は手動で method 推奨）
					"method"      : "method",       // method をそのまま許可する
					"augments"    : "extends",      // extends に統一
					"var"         : "variable"      // variable に統一
				}
			},
		},
		rules: {
			// Possible Errors
			"no-fallthrough"  : "error",  // case ステートメントのフォールスルーを禁止
			"no-return-assign": "error",  // return ステートメントで代入演算子を使用禁止
			"no-unreachable"  : "error",  // return, throw, continue, break ステートメントの後に到達不能なコードは不許可

			// Best Practices
			"eqeqeq"          : "error",  // タイプセーフでない比較演算子の使用を禁止
			"curly"           : "error",  // ブロック ステートメントの中括弧は省略禁止
			"yoda"            : "error",  // 条件比較時、条件のリテラル値が最初に、変数が2番目に来る
			"no-throw-literal": "error",  // 例外をスローする際、リテラルやその他表現のスローは不許可

			// Variable Declaration & Assignment
			"no-unused-vars": "warn",  // 宣言されているがコード内で未使用の変数がある場合に警告
			"prefer-const"  : "warn",  // 「const ではないが再割り当てされない変数」に警告

			// Stylistic Issues
			"comma-style"       : [ "error", "last" ],                      // 配列要素、オブジェクトプロパティ、または変数宣言と同じ行の後ろ or 上にカンマを置く
			"semi"              : [ "error", "always" ],                    // ステートメントの末尾にセミコロンを置く
			"no-inline-comments": "off",                                    // コードと同じ行へのコメントを許可
			"indent"            : [ "error", "tab", { "SwitchCase": 1 } ],  // コードのインデントタイプとサイズを指定
			"max-len"           : "off",                                    // コードの一行辺りの文字数制限を無効

			// Spacing
			"array-bracket-spacing": [ "error", "always" ],                            // 配列の括弧と他のトークンの間にスペースを入れる
			"block-spacing"        : [ "error", "always" ],                            // ブロックと同じ行上の次のトークンの内側にスペースを入れる
			"func-call-spacing"    : [ "error", "never" ],                             // 関数名とそれを呼び出すかっこの間のスペースは不許可
			"no-trailing-spaces"   : "error",                                          // 行末に空白文字 (スペース、タブ、その他の Unicode 空白文字) は不許可
			"space-before-blocks"  : [ "error", "always" ],                            // ブロックの前には常に少なくとも1つのスペースを入れる
			"spaced-comment"       : [ "error", "always" ],                            // // または /* で始まるコメント後にスペースを強制
			"keyword-spacing"      : [ "error", { "before": true, "after": true } ],   // キーワードの前後に一貫したスペースを入れる
			"space-infix-ops"      : [ "error", { "int32Hint": false } ],              // 挿入演算子の周囲にスペースが必要
			"comma-spacing"        : [ "error", { "before": false, "after": true } ],  // カンマ前後のスペース有無を指定
			"semi-spacing"         : [ "error", { "before": false, "after": true } ],  // セミコロン前後のスペース有無を指定
			"space-unary-ops"      : [ 2, { "words": true, "nonwords": false } ],      // words 単項演算子の後と nonwords 単項演算子の前後のスペースに関する一貫性を強制

			// Import
			"import-x/order": [
				"error", {
					"groups": [
						"builtin",   // Node.js 組み込みモジュール
						"external",  // 外部ライブラリ（npm package）
						[  // "internal（lib > util） > parent > sibling > index" の順で手動配置
							"internal",  // 内部モジュール（`@/` 等）
							"parent",    // 親ディレクトリ
							"sibling",   // 同じディレクトリ
							"index",     // index ファイル
						],
						"object",  // 変数・オブジェクト・定数定義
						"type",    // 型定義
					],
					pathGroups: [
						// WXT 関連のインポートは builtin の次に配置
						{
							pattern : "wxt{,/**}",
							group   : "builtin",
							position: "after",
						},
						// Vitest 関連のインポートは builtin の次に配置
						{
							pattern : "vitest{,/**}",
							group   : "builtin",
							position: "after",
						},
						// Svelte 関連のインポートは builtin の次に配置
						{
							pattern : "{svelte,**/*.svelte,**/*.svelte.*,./**/*.svelte,./**/*.svelte.*,../**/*.svelte,../**/*.svelte.*,@/**/*.svelte,@/**/*.svelte.*}",
							group   : "builtin",
							position: "after",
						}
					],
					pathGroupsExcludedImportTypes: [],  // builtin, external 等の特定グループが pathGroups から除外されるのを防ぐ（svelte 等を builtin グループとして扱う為に必要）
					"newlines-between": "ignore"        // グループ毎の改行ルールは無効化（カテゴリ分けの為の空行を許可）
				}
			],
			"import-x/newline-after-import": "error",  // 最後の import の後に空行を強制

			// Export
			"import-x/group-exports": "error",  // export を一箇所にまとめる
			"import-x/exports-last" : "error",  // export をファイル末尾に配置する

			// JSDoc: JSDoc ブロック内の アスタリスク（*）の縦の揃え
			"jsdoc/check-alignment": "warn",

			// JSDoc: 付与の推奨
			"jsdoc/require-jsdoc": [
				"warn", {
					"require": {
						"ClassDeclaration"   : true,  // クラス定義
						"MethodDefinition"   : true,  // クラス内メソッド
						"FunctionDeclaration": true   // 関数定義
					},
					"checkConstructors": false  // コンストラクタである事は自明な為、付与を任意（除外）とする
				}
			],

			// JSDoc: @param の説明前にハイフンを強制 (Google TS Style 準拠)
			"jsdoc/require-hyphen-before-param-description": [ "warn", "always" ],

			// JSDoc: 空行（グルーピング）の制御
			"jsdoc/tag-lines": [
				"warn", "any", {
					"startLines"          : 1,  // タグがある時は説明文との間に1行空ける
					"startLinesWithNoTags": 0,  // タグがない時は説明文の直ぐ後で閉じる
					"endLines"            : 0   // 最後のタグと閉じ記号の間は0行とする
				}
			],

			// JSDoc: 独自タグの許可設定
			"jsdoc/check-tag-names": [
				"warn", {
					"definedTags": [
						"lastModified",  // 最終更新日
						"dependency",    // 外部依存関係
						"support"        // 対応ブラウザや API バージョンの明記
					]
				}
			],

			// JSDoc: タグ順序の正規化
			"jsdoc/sort-tags": [
				"warn", {
					"linesBetween": 1,
					"tagSequence": [
						// Group 1: Info
						{ "tags": [ "file", "author", "version", "lastModified" ] },

						// Group 2: Status
						{ "tags": [ "deprecated" ] },

						// Group 3: Context
						{ "tags": [ "dependency", "support", "remarks" ] },

						// Group 4: Behavior
						{ "tags": [ "async", "generator", "fires", "listens" ] },

						// Group 5: Definition
						{
							"tags": [
								"public", "private", "protected", "static", "readonly",
								"class", "function", "method", "constructor", "interface", "property"
							]
						},

						// Group 6: Signature
						{ "tags": [ "template", "type", "param", "returns", "yields", "throws" ] },

						// Group 7: Reference
						{ "tags": [ "see", "example" ] }
					]
				}
			]
		}
	},
	{
		files: [
			"**/*.js",
			"**/*.mjs",
			"**/*.ts",
			"**/*.svelte",
			"**/*.svelte.js"
		],
		rules: {
			// Stylistic Issues
			"quotes": [ "error", "double", { avoidEscape: true, "allowTemplateLiterals": true } ]  // 可能な限り二重引用符を使用
		}
	},
	{
		// テストコード用のルール緩和
		files: [
			"tests/**/*.test.ts",
			"tests/**/*.test.js",
			"src/**/*.test.ts",
			"src/**/*.test.js"
		],
		rules: {
			// テスト内のヘルパー関数等では JSDoc を必須としない
			"jsdoc/require-jsdoc": "off",
			// テストの可読性を優先し、export の位置やまとめ方の制約を緩和
			"import-x/group-exports": "off",
			"import-x/exports-last" : "off"
		}
	}
];

/** @type {FlatConfig} */
const customRulesForJSON = [
	{
		files: [
			"**/*.json"
		],
		ignores: [
			"package.json",       // package.json は npm-check-updates 等のツールによる自動更新があるため無視
			"package-lock.json",  // npm が自動生成する package-lock.json は無視
		],
		plugins : { json },
		language: "json/json",
		rules   : {
			// Stylistic Issues
			// "indent": [ "error", "tab" ],  // npm-check-updates 等のツールによる package.json 更新時のスペースインデント維持のため無効化

			// Spacing
			"array-bracket-spacing": [ "error", "always" ],
			"no-trailing-spaces"   : "error",
			"comma-spacing"        : [ "error", { "before": false, "after": true } ]
		}
	}
];



/** @type {import('eslint').Linter.Config[]} */
export default [
	// Ignore certain files and directories
	{
		ignores: []
	},

	// Config for Global Variables
	{
		languageOptions: {
			globals: {
				...globals.browser,
				...globals.webextensions,
				chrome: "readonly"
			}
		}
	},

	// js.configs.recommended は files 未指定エントリを含むため、JS/TS/Svelte 系のみに限定する
	...restrictFiles(js.configs.recommended, [
		"**/*.js",
		"**/*.mjs",
		"**/*.ts",
		"**/*.mts",
		"**/*.svelte",
		"**/*.svelte.js"
	]),

	// tseslint.configs.recommended も files 未指定エントリ（@typescript-eslint/* ルール本体等）を含むため TS/Svelte 系のみに限定する
	...restrictFiles(tseslint.configs.recommended, [
		"**/*.ts",
		"**/*.mts",
		"**/*.cts",
		"**/*.tsx",
		"**/*.svelte",
		"**/*.svelte.ts",
	]),

	// svelte.configs.recommended も files 未指定エントリ（comment-directive 等）を含むため .svelte のみに限定する
	...restrictFiles(svelte.configs.recommended, [
		"**/*.svelte",
		"**/*.svelte.js",
		"**/*.svelte.ts"
	]),

	// Rules for TypeScript
	{
		files: [
			"**/*.ts",
			"**/*.mts"
		],
		// @eslint/markdown の processor が Markdown 内のコードフェンスを
		// "README.md/0_0.ts" のような仮想ファイルとして切り出すことがあり、
		// files パターンがこれにもマッチしてしまう。
		// これらは実際の tsconfig.json の include に含まれないため、
		// parserOptions.project 指定を適用すると Parsing error になる。
		ignores: [
			"**/*.md/**",
			"**/*.markdown/**"
		],
		languageOptions: {
			parser: tseslint.parser,
			parserOptions: {
				project: "./tsconfig.json",
			},
		},
	},
	{
		files: [
			"**/*.d.ts"  // .d.ts ファイル用の設定
		],
		languageOptions: {
			// .d.ts ファイルには parser と parserOptions を指定しない
		},
	},

	// Rules for Svelte
	{
		files: [
			"**/*.svelte"
		],
		languageOptions: {
			parserOptions: {
				parser: tseslint.parser,
				projectService: true,
				tsconfigRootDir: import.meta.dirname, extraFileExtensions: [ ".svelte" ]
			}
		}
	},

	// Add, Custom Rules
	...customRules,
	...customRulesForJSON,
	...customRulesLineBreakRules,

	// Override or add specific rules for TypeScript after recommended configs
	{
		files: [
			"**/*.ts",
			"**/*.mts",
			"**/*.svelte"
		],
		plugins: {
			"import-x": importX
		},
		rules: {
			"no-unused-vars": "off",                       // TypeScript では @typescript-eslint/no-unused-vars を使用するため無効化
			"@typescript-eslint/no-unused-vars": "warn",   // 宣言されているがコード内で未使用の変数がある場合に警告
			"@typescript-eslint/no-explicit-any": "warn",  // any 型の使用を許可しない (例外的に警告)

			// TypeScript 用の import ルール設定
			"import-x/no-unresolved": "off",  // TypeScript が解決するため無効化
		}
	}
];

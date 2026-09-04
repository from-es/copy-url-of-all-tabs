/**
 * changelogParser Tests
 *
 * Verifies Markdown parsing into ChangelogEntry objects with custom link and heading renderers.
 *
 * @file
 *
 * @see {@link project/vitest.config.ts} - Global settings
 * @see {@link project/tests/shared/support/setup.ts} - Shared mocks
 * @see {@link project/tests/shared/support/TestRunner.ts} - Test execution engine
 */

import { describe, beforeEach, afterEach, vi, type MockInstance } from "vitest";
import { parseChangelog }                                          from "@/entrypoints/changelog/lib/changelogParser";
import { TestRunner, type TestCase }                              from "../../shared/support/TestRunner";

// =============================================================================
// 1. Definition of test data
// =============================================================================

const SAMPLE_MARKDOWN = `
# Changelog

All notable changes to this project will be documented in this file.

## [2.0.0] - 2026-09-01
### Added
- New feature with [External Link](https://example.com)
- Internal link [Options Page](/options.html)
- Link with title [Docs](https://example.com/docs "Documentation")

## [1.0.0] - 2026-01-01
### Initial Release
- First release
`;

const testData = {
	parseChangelog: {
		success: [
			{
				name: "should return empty array when markdown is empty",
				input: "",
				expected: []
			},
			{
				name: "should return empty array when no version headers match",
				input: "# Changelog\n\nNo version sections here.",
				expected: []
			},
			{
				name: "should parse valid changelog markdown into entries with correct metadata",
				input: SAMPLE_MARKDOWN,
				expected: [
					{
						version: "2.0.0",
						date: "2026-09-01",
						hasH4Heading: true,
						hasExternalLinkWithBlank: true,
						hasInternalLinkWithoutBlank: true,
						hasLinkTitle: true
					},
					{
						version: "1.0.0",
						date: "2026-01-01",
						hasH4Heading: true,
						hasExternalLinkWithBlank: false,
						hasInternalLinkWithoutBlank: false,
						hasLinkTitle: false
					}
				]
			},
			{
				name: "should skip entries with missing version, date, or content",
				input: `
## [] - 2026-01-01
Missing version

## [1.0.0] - 
Missing date

## [1.1.0] - 2026-02-01

## [1.2.0] - 2026-03-01
Valid content
`,
				expected: [
					{
						version: "1.2.0",
						date: "2026-03-01"
					}
				]
			}
		]
	}
} as const satisfies Record<string, Record<string, readonly TestCase[]>>;

// =============================================================================
// 2. Orchestration
// =============================================================================

describe("changelogParser", () => {
	let warnSpy: MockInstance;

	beforeEach(() => {
		vi.clearAllMocks();
		warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
	});

	afterEach(() => {
		warnSpy.mockRestore();
	});

	describe("parseChangelog", () => {
		TestRunner.success(testData.parseChangelog.success, null, async (input, _ctx, caseData) => {
			const entries = await parseChangelog(input);

			if (caseData.name.includes("metadata")) {
				return entries.map((entry) => ({
					version: entry.version,
					date: entry.date,
					hasH4Heading: entry.contentHtml.includes("<h4>"),
					hasExternalLinkWithBlank: entry.contentHtml.includes('target="_blank"') && entry.contentHtml.includes('rel="noopener noreferrer"'),
					hasInternalLinkWithoutBlank: entry.contentHtml.includes('<a href="/options.html">Options Page</a>'),
					hasLinkTitle: entry.contentHtml.includes('title="Documentation"')
				}));
			}

			if (caseData.name.includes("skip entries")) {
				return entries.map((entry) => ({
					version: entry.version,
					date: entry.date
				}));
			}

			return entries;
		});
	});
});

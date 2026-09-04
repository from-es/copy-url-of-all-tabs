<script lang="ts">
	/**
	 * Main Svelte component for the changelog page.
	 *
	 * @file
	 */

	// Import Svelte
	import { onMount } from "svelte";

	// Import Svelte Module and Types
	import { changelogState, loadChangelog } from "../lib/changelogState.svelte";

	// Import Svelte Object
	import { shareStatus as status } from "@/assets/js/app/initializeSharedState.svelte.ts";

	// Import Svelte Component
	import Header from "@/assets/components/Header.svelte";

	// Import Module
	import { createSafeHTML }  from "@/assets/js/utils/setSafeHTML";
	import { setRootFontSize } from "@/assets/js/utils/setRootFontSize";

	// Import Types
	import type { Config as DOMPurifyConfig } from "dompurify";
	import type { ChangelogEntry }            from "../lib/changelogParser";



	onMount(async () => {
		initialize();

		await loadChangelog();
	});

	/**
	 * Configuration for DOMPurify.
	 *
	 * @type {DOMPurifyConfig}
	 *
	 * @see {@link https://github.com/cure53/DOMPurify/wiki/Default-TAGs-ATTRIBUTEs-allow-list-&-blocklist#default-tags-attributes-allow-list--blocklist|Default TAGs ATTRIBUTEs allow list & blocklist - DOMPurify}
	 */
	const SANITIZE_OPTIONS_FOR_MARKDOWN: DOMPurifyConfig = {
		USE_PROFILES: { html: true },  // The default HTML profile is applied for sanitization. SVG and MathML are not permitted.
		ADD_ATTR    : [ "target" ]     // Add "target" to the default allowlist.
	};

	/**
	 * Initializes the changelog page.
	 *
	 * @returns {void}
	 */
	function initialize(): void {
		setRootFontSize(status.config.OptionsPage.fontsize);
	}
</script>



<!-- Snippet: Renders a single version entry. -->
{#snippet version_entry(entry: ChangelogEntry, options: DOMPurifyConfig)}
	<article class="version-entry">
		<h3>[{entry.version}] - {entry.date}</h3>

		<div class="version-content">
			<!-- eslint-disable-next-line svelte/no-at-html-tags -->
			{@html createSafeHTML(entry.contentHtml, options)}
		</div>
	</article>
{/snippet}



<!-- Header metadata -->
<svelte:head>
	<title>Changelog - {status.define.Information.name}</title>
</svelte:head>

<Header />

<main id="contents">
	<article>
		<div class="entry">
			<h1>Changelog</h1>

			{#if changelogState.isLoading}
				<div class="status-message">
					<p>Loading changelog...</p>
				</div>
			{:else if changelogState.error}
				<div class="status-message error">
					<p>Error: {changelogState.error}</p>
				</div>
			{:else}
				<section id="latest">
					<h2>Latest</h2>

					{#each changelogState.latestEntries as entry (entry.version)}
						{@render version_entry(entry, SANITIZE_OPTIONS_FOR_MARKDOWN)}
					{/each}
				</section>

				<section id="past">
					<h2>Past</h2>

					<details>
						<summary>View all history</summary>

						<div id="marked">
							{#each changelogState.pastEntries as entry (entry.version)}
								{@render version_entry(entry, SANITIZE_OPTIONS_FOR_MARKDOWN)}
							{/each}
						</div>
					</details>
				</section>
			{/if}
		</div>
	</article>
</main>



<style>
	/* Styles are managed in external CSS (common.css, style.css), so only minimal structural maintenance is performed here. */
	.status-message {
		padding   : 2rem;
		text-align: center;
		font-size : 1.2rem;
	}

	.error {
		border-radius   : 0.5rem;
		color           : #d32f2f;
		background-color: #fdecea;
	}

	/* Fix font size for lists in Markdown content */
	:global(.version-content ul > li) {
		font-size: 1rem !important;
	}
</style>

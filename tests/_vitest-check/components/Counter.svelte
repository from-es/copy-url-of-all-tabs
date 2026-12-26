<script lang="ts">
	/**
	 * This component provides a simple counter interface for smoke testing Svelte components
	 * with Vitest and @testing-library/svelte.
	 *
	 * @file
	 */

	import { onMount } from "svelte";

	let { count = $bindable(0) }: { count?: number } = $props();
	const increment = () => {
		count += 1;
	};

	onMount(() => {
		// If browser-specific lifecycle functions like onMount are included,
		// an error will occur if Vitest does not correctly recognize the browser environment.
		console.log("Counter component mounted");
	});
</script>

<main>
	<h1>Counter</h1>
	<p>Current count: {count}</p>
	<button onclick={increment}>Increment</button>
</main>
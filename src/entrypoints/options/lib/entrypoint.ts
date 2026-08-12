/**
 * Main entry point for the options page.
 *
 * @file
 * @lastModified 2026-05-04
 */

// Import Svelte
import { mount } from "svelte";

// Import Svelte Component & Types
import App          from "../components/App.svelte";
import type AppType from "../components/App.svelte";

// Import Svelte Module
import { initializeSharedState } from "@/assets/js/app/initializeSharedState.svelte.ts";

// Import Module
import { initializeConfig } from "@/assets/js/app/initializeConfig";
import { logging }          from "@/assets/js/app/logging";

// Import CSS
import "../css/style.css";



/**
 * The Svelte application instance.
 */
let app: ReturnType<typeof mount> | AppType | null = null;

window.addEventListener("load", main);

/**
 * Initializes and mounts the Svelte application.
 *
 * Initializes the configuration, logging, and shared state, then mounts the Svelte application to the document body.
 *
 * @returns {Promise<void>}
 */
async function main(): Promise<void> {
	console.clear();

	// Initialize settings
	const { config, define } = await initializeConfig(null);

	// Set logging console
	logging(config, define);

	// Initialize Share State Object
	const route = {
		name  : "route",
		value : { page: window.location.hash.replace("#", "") || define.OptionsPageDefaultRoute },
		freeze: false
	};
	initializeSharedState(config, define, route);

	// Mounting the starting module
	const target = document.body;
	app = mount(App, { target });
}



export { app };

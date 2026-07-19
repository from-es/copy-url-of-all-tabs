import { defineConfig, UserManifest }         from "wxt";
import { type ConfigEnv, type WxtViteConfig } from "wxt";
import { manifest }                           from "./src/manifest";


const getViteConfig: (env: ConfigEnv) => WxtViteConfig | Promise<WxtViteConfig> = (env) => {
	// console.debug("Debug: env:", env);

	return {
		build: {
			sourcemap: env.mode === "sourcemap",

			/**
			 * Workaround for security and Isolated World behavior changes in
			 * Chrome v151.0.7912.0 (Dev) and later.
			 *
			 * Loading resources with the `crossorigin` attribute in popups or
			 * the options page can trigger errors such as:
			 *
			 * - "cross-world extension resource mismatch"
			 * - "not used within a few seconds"
			 *
			 * To avoid these issues, module preloading is disabled.
			 */
			modulePreload: false
		}
	};
};
const getManifest = (env: ConfigEnv): UserManifest => {
	const obj: UserManifest = structuredClone(manifest); // Create a deep copy to avoid modifying the original manifest
	const browser           = env.browser;

	switch (browser) {
		case "chrome":
			delete obj.browser_specific_settings;
			break;
		case "firefox":
			delete obj.minimum_chrome_version;
			break;
		default:
			break;
	}

	// console.debug("Debug: [wxt.config.ts] Generated manifest:", { browser, manifest: obj });

	return obj;
};


// See https://wxt.dev/api/config.html
export default defineConfig({
	srcDir        : "src",
	publicDir     : "src/public",
	outDirTemplate: "{{browser}}-mv{{manifestVersion}}",

	modules: [ "@wxt-dev/module-svelte" ],

	vite    : getViteConfig,
	manifest: getManifest
});
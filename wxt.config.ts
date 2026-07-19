import { defineConfig, UserManifest }         from "wxt";
import { type ConfigEnv, type WxtViteConfig } from "wxt";
import { manifest }                           from "./src/manifest";


const getViteConfig: (env: ConfigEnv) => WxtViteConfig | Promise<WxtViteConfig> = (env) => {
	// console.debug("Debug: env:", env);

	return {
		build: {
			sourcemap: env.mode === "sourcemap"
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
<script lang="ts">
	/**
	 * Import / Export section component for the options page.
	 *
	 * @file
	 */

	// Import Svelte Object
	import { shareStatus as status } from "@/assets/js/app/initializeSharedState.svelte.ts";

	// Import NPM Package
	import dayjs from "dayjs";

	// Import Module
	import { cloneObject }                    from "@/assets/js/lib/CloneObject";
	import { ConfigManager, MIME_TO_EXT_MAP } from "@/assets/js/lib/ConfigManager";
	import { PopoverMessage }                 from "@/assets/js/lib/MessageManager/PopoverMessage";
	import { StorageManager }                 from "@/assets/js/lib/StorageManager";
	import { initializeConfig }               from "@/assets/js/app/initializeConfig";
	import { reInitialize }                   from "../lib/utils/settingsHelper";

	// Import Types
	import type { Config, Status }         from "@/assets/js/types";
	import type { MimeType, ExportResult } from "@/assets/js/lib/ConfigManager";



	/**
	 * Click event for the Import Settings button. Reads settings from a JSON file.
	 *
	 * @returns {Promise<void>}
	 */
	async function eventImportConfig(): Promise<void> {
		await importConfig(status, "application/json");
	}

	/**
	 * Click event for the Export Settings button. Exports current settings to a JSON file.
	 *
	 * @returns {Promise<void>}
	 */
	async function eventExportConfig(): Promise<void> {
		await exportConfig(status, "application/json", "YYYY-MM-DD_HH-mm-ss");
	}

	type MessageOption = Parameters<typeof PopoverMessage.create>[0];

	/**
	 * Safely clones a message template and displays it via PopoverMessage.
	 * Avoids non-null assertions by validating the cloned message object.
	 *
	 * @param {MessageOption | undefined} template - Message template object.
	 * @param {string[]}                  details  - Optional message detail lines to append.
	 */
	function showPopoverNotification(template: MessageOption | undefined, details?: string[]): void {
		if (!template) {
			console.warn("WARN(ui): showPopoverNotification: message template is undefined");
			return;
		}

		const cloned = cloneObject(template);
		if (!cloned) {
			console.warn("WARN(ui): showPopoverNotification: failed to clone message template");

			return;
		}

		if (details && details.length > 0) {
			const currentMessage = Array.isArray(cloned.message) ? cloned.message : [ cloned.message ];
			cloned.message       = [ ...currentMessage, ...details ];
		}

		PopoverMessage.create(cloned);
	}

	/**
	 * Imports application config from a file and updates the app status.
	 *
	 * @param   {Status}        currentStatus - Application state object.
	 * @param   {MimeType}      mimetype      - The expected MIME type of the file to import.
	 * @returns {Promise<void>}
	 */
	async function importConfig(currentStatus: Status, mimetype: MimeType): Promise<void> {
		const result = await ConfigManager.importFile(mimetype);

		// Return early if the user canceled the file selection to avoid displaying an error notification.
		if (typeof result?.isUserCancel === "boolean" && result.isUserCancel) {
			return;
		}

		if (result.success) {
			try {
				const _config    = JSON.parse(result.content as string);
				const save       = false;
				const { config } = await initializeConfig(_config, save);

				currentStatus.config = config;
				reInitialize(status);

				showPopoverNotification(currentStatus.define.Message.Setting_ImportConfig_Success);
			} catch (error) {
				const err      = error as Error;
				const template = currentStatus.define.Message.Setting_ImportConfig_Error;
				const details  = [ `Failed to process configuration: ${err.message}` ];

				console.error("ERROR(config): Failure: load configuration, parsing or initialization failed", { error });

				if (err instanceof SyntaxError) {
					details.push(
						"The file may be corrupted or the character encoding may not be UTF-8.",
						"Please check the file format and encoding."
					);
				}

				showPopoverNotification(template, details);
			}
		} else {
			const template = currentStatus.define.Message.Setting_ImportConfig_Error;
			showPopoverNotification(template, [ result.message ]);
		}
	}

	/**
	 * Exports the current application config to a JSON file and initiates a download.
	 *
	 * @param   {Status}        currentStatus - The current status object of the application, containing config and define.
	 * @param   {string}        mimetype      - The MIME type for the exported file.
	 * @param   {string}        timeFormat    - The `dayjs` format string to use for the timestamp in the filename.
	 * @returns {Promise<void>}
	 */
	async function exportConfig(currentStatus: Status, mimetype: MimeType, timeFormat: string): Promise<void> {
		const define = currentStatus.define;

		/**
		 * Loads config from storage. Throws an error if config does not exist.
		 *
		 * @returns {Promise<Config>} The loaded config object.
		 * @throws  {Error}           If loading fails or config is not found.
		 */
		const getSetting = async (): Promise<Config> => {
			const keyname = define.Storage.keyname;
			const data    = await StorageManager.load<{ [key: string]: Config }>(keyname);

			if (data === null) {
				throw new Error("Failure: an error occurred while loading config from storage in exportConfig.getSetting");
			}

			const setting = data?.[keyname];

			if (!setting) {
				console.warn("WARN(storage): Failure: load configuration from storage for export");
				throw new Error("Failure: could not find saved config in exportConfig.getSetting");
			}

			return setting;
		};

		/**
		 * Generates a filename for the export.
		 *
		 * @returns {string} The generated filename.
		 */
		const getFileName = (): string => {
			const getFilenameExtension = (): string => {
				const extensions     = MIME_TO_EXT_MAP[mimetype];
				const firstCandidate = extensions?.[0];
				const extension      = firstCandidate ?? "txt";
				const result         = extension.replace(/^\./, "");

				if (!firstCandidate) {
					console.warn("WARN(config): export configuration: no extension found for mimetype, defaulting to txt", { mimetype, availableMimeTypes: MIME_TO_EXT_MAP });
				}

				return result;
			};

			const appName    = define.Information.name.replace(/\s/g, "-");
			const appVersion = define.Information.version;
			const datestr    = dayjs().format(timeFormat);

			return `${appName}_v${appVersion}_${datestr}.${getFilenameExtension()}`;
		};

		/**
		 * Aggregates the series of processes from data acquisition to export execution.
		 *
		 * @returns {Promise<ExportResult>}
		 */
		const performExport = async (): Promise<ExportResult> => {
			const setting  = await getSetting();
			const filename = getFileName();
			const content  = JSON.stringify(setting, null, "\t");

			return ConfigManager.exportFile(content, filename, mimetype);
		};

		try {
			const result   = await performExport();
			const template = result.success ? define.Message.Setting_ExportConfig_Success : define.Message.Setting_ExportConfig_Error;
			const details  = !result.success ? [ result.message ] : undefined;

			showPopoverNotification(template, details);
		} catch (error) {
			const err      = error as Error;
			const template = define.Message.Setting_ExportConfig_Error;
			const details  = [ `Failed to export configuration: ${err.message}` ];

			console.error("ERROR(config): Failure: configuration export failed", { error: err });
			showPopoverNotification(template, details);
		}
	}
</script>



<article id="config">
	<h1>Import &#47; Export</h1>

	<section>
		<button id="Config-import" title="Import Settings" onclick={ eventImportConfig }>Import</button>
		<button id="Config-export" title="Export Settings" onclick={ eventExportConfig }>Export</button>
	</section>
</article>

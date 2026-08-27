/**
 * Utility for creating a migration context based on configuration definition.
 *
 * @file
 */

// Import Module
import { cloneObject } from "@/assets/js/lib/CloneObject";

// Import Types
import type { Define }           from "@/assets/js/types";
import type { MigrationContext } from "./types";



/**
 * Creates a migration context object based on the provided definition.
 *
 * @param   {Define}           define - The configuration definition object.
 * @returns {MigrationContext}          The constructed migration context.
 */
export function createMigrationContext(define: Define): MigrationContext {
	return cloneObject(define.Config);
}

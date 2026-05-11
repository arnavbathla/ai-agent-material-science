/**
 * Tool registry barrel.
 *
 * Importing this module triggers side-effect registration of every built-in
 * tool. The agent runtime calls `ensureToolsRegistered()` at startup to make
 * sure the registry is populated before processing the first agent run.
 */

import './data';
import './analysis';
import './artifact';
import './system';
export {
  registerTool,
  getTool,
  listTools,
  listToolsByCategory,
  ensureToolsRegistered,
} from './registry';
export type { ToolContext, ToolDefinition } from './types';

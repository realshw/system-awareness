import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { dateGuidelines } from "./date.ts";
import { scratchGuidelines } from "./scratch.ts";
import { systemGuidelines } from "./system.ts";
import { tmuxGuidelines } from "./tmux.ts";
import { type Guidelines, reason, warn } from "./util.ts";

type Prepare = () => Guidelines | undefined | Promise<Guidelines | undefined>;

async function detectAll(ctx: ExtensionContext): Promise<Guidelines> {
  const checks: Prepare[] = [
    () => systemGuidelines(),
    () => ["Ask the user before reading git commit history or Pi session transcripts."],
    () => scratchGuidelines(ctx),
    () => tmuxGuidelines(ctx),
    () => dateGuidelines(),
  ];

  const results = await Promise.all(
    checks.map(async (prepare) => {
      try {
        return await prepare();
      } catch (error) {
        warn(ctx, reason(error));
        return undefined;
      }
    }),
  );
  return results.flatMap((guidelines) => guidelines ?? []);
}

export default function (pi: ExtensionAPI) {
  // Cache detection (including the date) so the system prompt stays stable for prompt caching.
  let ready: Promise<Guidelines> | undefined;

  pi.on("before_agent_start", async (event, ctx) => {
    ready ??= detectAll(ctx);
    const guidelines = await ready;
    if (guidelines.length > 0) {
      event.systemPromptOptions.promptGuidelines.push(...guidelines);
    }
  });
}

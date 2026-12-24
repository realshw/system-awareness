import { mkdirSync } from "node:fs";
import { isAbsolute } from "node:path";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { reason, type Guidelines, warn } from "./util.ts";

const TEMP_ENV_VARS = ["TMPDIR", "TEMP", "TMP"] as const;

export async function scratchGuidelines(
  ctx: ExtensionContext,
  env: NodeJS.ProcessEnv = process.env,
): Promise<Guidelines> {
  for (const name of TEMP_ENV_VARS) {
    const value = env[name];
    if (typeof value !== "string" || value.trim() === "") {
      continue;
    }

    const candidate = value.trim();
    // Reject paths not absolute on this platform; mkdir would create a local directory named after them.
    if (!isAbsolute(candidate)) {
      warn(ctx, `Ignoring ${name}="${candidate}": path is not absolute on this platform`);
      continue;
    }

    try {
      mkdirSync(candidate, { recursive: true });
    } catch (error) {
      warn(ctx, `Could not create "${candidate}" from ${name}: ${reason(error)}`);
      continue;
    }

    return [
      `Use ${candidate} for temporary scratch files.`,
      `Ask the user before reading existing scratch files.`,
    ];
  }

  return [];
}

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";

export type Guidelines = string[];

/** Promise wrapper for execFile; keep detection off the event loop. */
const exec = promisify(execFile);

export async function succeeds(file: string, args: string[]): Promise<boolean> {
  try {
    await exec(file, args, { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

export async function guidelineIfAvailable(file: string, args: string[], text: string): Promise<string | undefined> {
  return (await succeeds(file, args)) ? text : undefined;
}

export async function commandOutput(file: string, args: string[]): Promise<string> {
  const { stdout } = await exec(file, args, { timeout: 5000 });
  return stdout.trim();
}

export function warn(ctx: ExtensionContext, message: string) {
  if (ctx.hasUI) {
    ctx.ui.notify(message, "warning");
  } else {
    process.stderr.write(`system-awareness: ${message}\n`);
  }
}

export function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

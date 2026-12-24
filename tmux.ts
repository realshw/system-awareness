import { existsSync } from "node:fs";
import { join } from "node:path";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { getAgentDir } from "@earendil-works/pi-coding-agent";
import { type Guidelines, succeeds, warn } from "./util.ts";
import { isWindows } from "./system.ts";

const SESSION = "cowork";
const AGENT_DIR = getAgentDir();
const BASH_SCRIPT = join(AGENT_DIR, "new-tmux-session.sh");
const PWSH_SCRIPT = join(AGENT_DIR, "new-tmux-session.ps1");
const MUX = isWindows() ? "psmux" : "tmux";
const SHELL = isWindows() ? "pwsh" : "bash";

function sessionCreation(mux: string): { file: string; args: string[]; script?: string } {
  if (isWindows() && existsSync(PWSH_SCRIPT)) {
    return {
      file: SHELL,
      args: ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", PWSH_SCRIPT],
      script: PWSH_SCRIPT,
    };
  }
  // Run the POSIX script with bash; no shebang or executable bit required.
  if (!isWindows() && existsSync(BASH_SCRIPT)) {
    return { file: SHELL, args: [BASH_SCRIPT], script: BASH_SCRIPT };
  }
  return { file: mux, args: ["new-session", "-d", "-s", SESSION] };
}

async function ensureSession(ctx: ExtensionContext): Promise<string | undefined> {
  if (!(await succeeds(MUX, ["-V"]))) {
    return undefined;
  }
  if (await succeeds(MUX, ["has-session", "-t", SESSION])) {
    return MUX;
  }

  const { file, args, script } = sessionCreation(MUX);
  // Warn on script failure; recheck the session afterward.
  if (!(await succeeds(file, args)) && script) {
    warn(ctx, `Could not run ${script}`);
    return undefined;
  }
  if (await succeeds(MUX, ["has-session", "-t", SESSION])) {
    return MUX;
  }
  warn(ctx, `Could not create ${MUX} session "${SESSION}"`);
  return undefined;
}

export async function tmuxGuidelines(ctx: ExtensionContext): Promise<Guidelines | undefined> {
  const mux = await ensureSession(ctx);
  if (!mux) {
    return undefined;
  }
  return [
    `Use ${mux} session "${SESSION}" for background and interactive shell tasks.`,
    `Check each ${mux} pane's current process before sending keys; a pane may run any program.`,
  ];
}

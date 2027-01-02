import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { promisify } from "node:util";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

/** Promise wrapper for execFile; keep detection off the event loop. */
const exec = promisify(execFile);

function warn(ctx: ExtensionContext, message: string) {
  if (ctx.hasUI) {
    ctx.ui.notify(message, "warning");
  } else {
    process.stderr.write(`system-awareness: ${message}\n`);
  }
}

function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function osReleaseValue(raw: string): string {
  const value = raw.trim();
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
    return value.slice(1, -1).replace(/\\(["\\$`])/g, "$1");
  }
  if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1);
  }

  return value.replace(/\s+#.*$/, "").trim();
}

async function detectDistro(): Promise<string | undefined> {
  try {
    const content = await readFile("/etc/os-release", "utf8");
    const fields: Record<string, string> = {};
    for (const line of content.split(/\r?\n/)) {
      const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line);
      if (match) {
        fields[match[1]] = osReleaseValue(match[2]);
      }
    }

    if (fields.PRETTY_NAME) {
      return fields.PRETTY_NAME;
    }
    if (fields.NAME) {
      return fields.VERSION_ID ? `${fields.NAME} ${fields.VERSION_ID}` : fields.NAME;
    }

    return undefined;
  } catch {
    return undefined;
  }
}

async function detectUname(): Promise<string | undefined> {
  try {
    const { stdout } = await exec("uname", ["-s", "-r", "-m"], { timeout: 5000 });
    return stdout.trim() || undefined;
  } catch {
    return undefined;
  }
}

async function elevation(windows: boolean, termux: boolean): Promise<string | undefined> {
  let file: string;
  let args: string[];
  let text: string;

  if (windows) {
    file = "gsudo";
    args = ["--version"];
    text = "Use gsudo for privileged commands.";
  } else if (termux) {
    file = "su";
    args = ["-c", "true"];
    text = "Use su -c '<command>' for privileged commands; this phone is rooted.";
  } else {
    file = "sudo";
    args = ["-n", "true"];
    text = "Use sudo for privileged commands; it is passwordless on this machine.";
  }

  try {
    await exec(file, args, { timeout: 5000 });
    return text;
  } catch {
    return undefined;
  }
}

export default function (pi: ExtensionAPI) {
  pi.on("before_agent_start", async (event, ctx) => {
    const guidelines: string[] = [];

    try {
      // True only on native Windows; treat WSL as Linux.
      const windows = process.platform === "win32";

      // Windows and Termux lack /etc/os-release.
      const termux = Boolean(process.env.TERMUX_VERSION);

      let os: string | undefined;
      if (windows) {
        os = "Windows";
      } else if (termux) {
        os = "Termux on Android";
      } else {
        os = (await detectDistro()) ?? (await detectUname());
      }

      let device: string;
      if (termux) {
        device = "phone";
      } else if (windows) {
        device = "PC";
      } else {
        device = "machine";
      }

      const platform = os ? ` (${os})` : "";
      guidelines.push(`Use this ${device}'s native package manager and filesystem layout${platform}.`);

      if (windows) {
        guidelines.push("Use PowerShell to change the registry; Registry Editor may be disabled.");
      }

      const elevate = await elevation(windows, termux);
      if (elevate) {
        guidelines.push(elevate);
      }
    } catch (error) {
      warn(ctx, reason(error));
    }

    try {
      const candidate = process.env.TMPDIR?.trim();
      if (candidate) {
        // Reject paths not absolute on this platform.
        if (!isAbsolute(candidate)) {
          warn(ctx, `Ignoring TMPDIR="${candidate}": path is not absolute on this platform`);
        } else {
          guidelines.push(`Use ${candidate} for temporary scratch files.`);
        }
      }
    } catch (error) {
      warn(ctx, reason(error));
    }

    try {
      const now = new Date();
      const date = new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(now);

      const timeZone = new Intl.DateTimeFormat("en-US", { timeZoneName: "short" })
        .formatToParts(now)
        .find((part) => part.type === "timeZoneName")?.value;
      guidelines.push(`Today is ${date}${timeZone ? ` (${timeZone})` : ""}.`);
    } catch (error) {
      warn(ctx, reason(error));
    }

    event.systemPromptOptions.promptGuidelines.push(...guidelines);
  });
}

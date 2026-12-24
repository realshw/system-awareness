import { fileURLToPath } from "node:url";
import { commandOutput, guidelineIfAvailable, type Guidelines } from "./util.ts";

const osReleaseScript = fileURLToPath(new URL("./detect-os-release.sh", import.meta.url));

/** True only on native Windows; treat WSL as Linux. */
export function isWindows(): boolean {
  return process.platform === "win32";
}

export function isTermux(): boolean {
  return Boolean(process.env.TERMUX_VERSION);
}

async function detectDistro(): Promise<string | undefined> {
  try {
    const output = await commandOutput("sh", [osReleaseScript]);
    return output || undefined;
  } catch {
    return undefined;
  }
}

async function detectUname(): Promise<string | undefined> {
  try {
    const output = await commandOutput("uname", ["-s", "-r", "-m"]);
    return output || undefined;
  } catch {
    return undefined;
  }
}

async function detectOs(): Promise<string | undefined> {
  return (await detectDistro()) ?? (await detectUname());
}

async function elevation(windows: boolean, termux: boolean): Promise<string | undefined> {
  if (windows) {
    return guidelineIfAvailable("gsudo", ["--version"], "Use gsudo for privileged commands.");
  }
  if (termux) {
    return guidelineIfAvailable(
      "su",
      ["-c", "true"],
      "Use su -c '<command>' for privileged commands; this phone is rooted.",
    );
  }
  return guidelineIfAvailable(
    "sudo",
    ["-n", "true"],
    "Use sudo for privileged commands; it is passwordless on this machine.",
  );
}

export async function systemGuidelines(): Promise<Guidelines> {
  const windows = isWindows();
  // Windows and Termux lack /etc/os-release.
  const termux = isTermux();
  const os = windows ? "Windows" : termux ? "Termux on Android" : await detectOs();

  const device = termux ? "phone" : windows ? "PC" : "machine";
  const platform = os ? ` (${os})` : "";
  const guidelines = [`Use this ${device}'s native package manager and filesystem layout${platform}.`];

  if (windows) {
    guidelines.push("Use PowerShell to change the registry; Registry Editor may be disabled.");
  }

  const elevate = await elevation(windows, termux);
  if (elevate) {
    guidelines.push(elevate);
  }
  return guidelines;
}

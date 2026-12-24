import type { Guidelines } from "./util.ts";

export function dateGuidelines(now = new Date()): Guidelines {
  const date = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(now);

  const timeZone = new Intl.DateTimeFormat("en-US", { timeZoneName: "short" })
    .formatToParts(now)
    .find((part) => part.type === "timeZoneName")?.value;

  return [`Today is ${date}${timeZone ? ` (${timeZone})` : ""}.`];
}

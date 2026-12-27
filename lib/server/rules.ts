export const E164 = /^\+[1-9]\d{7,14}$/;
export function inCallingWindow(
  date: Date,
  timezone: string,
  start: number,
  end: number,
) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "numeric",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === "hour")?.value);
  const day = parts.find((p) => p.type === "weekday")?.value;
  return day !== "Sat" && day !== "Sun" && hour >= start && hour < end;
}
export function safeOutcome(value: unknown) {
  return typeof value === "string" &&
    [
      "interested",
      "not_interested",
      "callback_requested",
      "handoff_requested",
      "opt_out",
      "resolved",
      "unresolved",
    ].includes(value)
    ? value
    : null;
}

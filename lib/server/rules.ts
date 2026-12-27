import {
  FAQ_CATEGORIES,
  LANGUAGE_LABELS,
  MODEL_OPTIONS,
  OUTCOME_OPTIONS,
  VOICE_OPTIONS,
} from "../prompt";

export const E164 = /^\+[1-9]\d{7,14}$/;
export const UUID_RE =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export function isValidTimezone(timezone: string): boolean {
  if (!timezone || timezone.length > 100) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export function isValidVoiceId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    VOICE_OPTIONS.some((voice) => voice.id === value)
  );
}

export function isValidModel(value: unknown): value is string {
  return (
    typeof value === "string" &&
    MODEL_OPTIONS.some((model) => model.id === value)
  );
}

export function isValidLanguage(value: unknown): value is string {
  return typeof value === "string" && value in LANGUAGE_LABELS;
}

export function isValidFaqCategory(value: unknown): value is string {
  return (
    typeof value === "string" &&
    (FAQ_CATEGORIES as readonly string[]).includes(value)
  );
}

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
    (OUTCOME_OPTIONS as readonly string[]).includes(value)
    ? value
    : null;
}

export function parseNullableCost(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export function parseIsoTimestamp(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
}

export function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  return [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ].join("\r\n");
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export type ParsedContactRow = {
  name: string;
  phone: string;
  consentSource: string;
};

export function parseContactsCsv(
  csvText: string,
  maxRows = 250,
): { rows: ParsedContactRow[]; errors: string[] } {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return { rows: [], errors: ["CSV is empty"] };

  const headerCells = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const looksLikeHeader =
    headerCells.includes("name") &&
    headerCells.includes("phone") &&
    (headerCells.includes("consent_source") ||
      headerCells.includes("consentsource") ||
      headerCells.includes("consent"));

  const startIndex = looksLikeHeader ? 1 : 0;
  const nameIdx = looksLikeHeader ? headerCells.indexOf("name") : 0;
  const phoneIdx = looksLikeHeader ? headerCells.indexOf("phone") : 1;
  const sourceIdx = looksLikeHeader
    ? headerCells.findIndex((h) =>
        ["consent_source", "consentsource", "consent"].includes(h),
      )
    : 2;

  const rows: ParsedContactRow[] = [];
  const errors: string[] = [];

  for (let i = startIndex; i < lines.length && rows.length < maxRows; i++) {
    const cols = splitCsvLine(lines[i]);
    const rowNum = i + 1;
    const name = (cols[nameIdx] || "").slice(0, 120);
    const phone = (cols[phoneIdx] || "").replace(/\s+/g, "").slice(0, 20);
    const consentSource = (cols[sourceIdx] || "").slice(0, 500);

    if (!name || !E164.test(phone) || !consentSource) {
      errors.push(
        `Row ${rowNum}: requires name, E.164 phone (+...), and consent source`,
      );
      continue;
    }
    rows.push({ name, phone, consentSource });
  }

  if (lines.length - startIndex > maxRows) {
    errors.push(`Only the first ${maxRows} rows were processed`);
  }

  return { rows, errors };
}

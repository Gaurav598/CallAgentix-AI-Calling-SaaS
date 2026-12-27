import { Pool, type QueryResultRow } from "pg";

const globalForDb = globalThis as unknown as { callagentixPool?: Pool };
export function db() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  return (globalForDb.callagentixPool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
  }));
}
export async function query<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = [],
) {
  return db().query<T>(sql, params);
}

import { getSql, missingDbEnv, method, send } from "./_shared.mjs";

export default async function handler(req, res) {
  if (!method(req, res, ["GET"])) return;
  const missing = missingDbEnv();
  if (missing.length) return send(res, 500, { ok: false, database: "not_configured", error: `Environment variable belum diisi: ${missing.join(", ")}` });
  try {
    const rows = await getSql()`SELECT NOW() AS now`;
    return send(res, 200, { ok: true, database: "connected", now: rows[0]?.now ?? null });
  } catch (error) {
    console.error("HEALTH_DB_ERROR", error);
    return send(res, 500, { ok: false, database: "error", error: "Database connection failed." });
  }
}

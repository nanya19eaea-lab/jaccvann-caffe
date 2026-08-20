import { getSql, missingDbEnv, method, requireAdmin, send } from "../_shared.mjs";

export default async function handler(req, res) {
  if (!method(req, res, ["GET"])) return;
  if (!requireAdmin(req, res)) return;
  const missing = missingDbEnv();
  if (missing.length) return send(res, 500, { ok: false, error: "Server belum dikonfigurasi." });
  try {
    const sql = getSql();
    const rows = await sql`
      SELECT COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status='PENDING')::int AS pending,
        COUNT(*) FILTER (WHERE status='CONFIRMED')::int AS confirmed,
        COUNT(*) FILTER (WHERE status='PREPARING')::int AS preparing,
        COUNT(*) FILTER (WHERE status='READY')::int AS ready,
        COUNT(*) FILTER (WHERE status='COMPLETED')::int AS completed,
        COUNT(*) FILTER (WHERE status='CANCELLED')::int AS cancelled
      FROM orders
    `;
    return send(res, 200, { ok: true, stats: rows[0] });
  } catch (error) {
    console.error("ADMIN_STATS_ERROR", error);
    return send(res, 500, { ok: false, error: "Gagal mengambil statistik." });
  }
}

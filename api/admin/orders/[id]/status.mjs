import { getSql, missingDbEnv, method, body, requireAdmin, send, STATUSES } from "../../../_shared.mjs";

export default async function handler(req, res) {
  if (!method(req, res, ["PATCH"])) return;
  if (!requireAdmin(req, res)) return;
  const missing = missingDbEnv();
  if (missing.length) return send(res, 500, { ok: false, error: "Server belum dikonfigurasi." });
  const id = Number(req.query?.id);
  const status = String(body(req).status || "").toUpperCase();
  if (!Number.isSafeInteger(id) || id < 1 || !STATUSES.includes(status)) return send(res, 400, { ok: false, error: "ID atau status tidak valid." });
  try {
    const sql = getSql();
    const rows = await sql`
      UPDATE orders SET status = ${status} WHERE id = ${id}
      RETURNING id, status, updated_at
    `;
    if (!rows.length) return send(res, 404, { ok: false, error: "Pesanan tidak ditemukan." });
    return send(res, 200, { ok: true, order: rows[0] });
  } catch (error) {
    console.error("UPDATE_STATUS_ERROR", error);
    return send(res, 500, { ok: false, error: "Gagal mengubah status pesanan." });
  }
}

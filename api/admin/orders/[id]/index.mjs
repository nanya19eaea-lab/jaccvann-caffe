import { getSql, missingDbEnv, method, requireAdmin, send } from "../../../_shared.mjs";

export default async function handler(req, res) {
  if (!method(req, res, ["DELETE"])) return;
  if (!requireAdmin(req, res)) return;
  if (missingDbEnv().length) return send(res, 500, { ok: false, error: "Server belum dikonfigurasi." });

  const id = Number(req.query?.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return send(res, 400, { ok: false, error: "ID pesanan tidak valid." });
  }

  try {
    const sql = getSql();
    const rows = await sql`
      DELETE FROM orders
      WHERE id = ${id}
      RETURNING id
    `;
    if (!rows.length) return send(res, 404, { ok: false, error: "Pesanan tidak ditemukan." });
    return send(res, 200, { ok: true, deleted_order_id: rows[0].id });
  } catch (error) {
    console.error("DELETE_ORDER_ERROR", error);
    return send(res, 500, { ok: false, error: "Gagal menghapus pesanan." });
  }
}

import { getSql, missingDbEnv, method, requireAdmin, send, STATUSES } from "../_shared.mjs";

export default async function handler(req, res) {
  if (!method(req, res, ["GET"])) return;
  if (!requireAdmin(req, res)) return;
  const missing = missingDbEnv();
  if (missing.length) return send(res, 500, { ok: false, error: "Server belum dikonfigurasi." });
  const status = String(req.query?.status || "ALL").toUpperCase();
  const parsedLimit = Number(req.query?.limit || 100);
  const limit = Math.min(Math.max(Number.isFinite(parsedLimit) ? Math.trunc(parsedLimit) : 100, 1), 200);
  if (status !== "ALL" && !STATUSES.includes(status)) return send(res, 400, { ok: false, error: "Status filter tidak valid." });

  try {
    const sql = getSql();
    const orders = status === "ALL"
      ? await sql`
          SELECT id, customer_name, customer_phone, order_type, table_number, payment_method, client_order_id, note, total, status, created_at, updated_at
          FROM orders ORDER BY created_at DESC LIMIT ${limit}`
      : await sql`
          SELECT id, customer_name, customer_phone, order_type, table_number, payment_method, client_order_id, note, total, status, created_at, updated_at
          FROM orders WHERE status = ${status} ORDER BY created_at DESC LIMIT ${limit}`;

    const result = [];
    for (const order of orders) {
      const items = await sql`
        SELECT id, order_id, product_id, product_name, price, quantity
        FROM order_items WHERE order_id = ${order.id} ORDER BY id ASC
      `;
      result.push({ ...order, total: Number(order.total), items });
    }
    return send(res, 200, { ok: true, orders: result });
  } catch (error) {
    console.error("ADMIN_ORDERS_ERROR", error);
    return send(res, 500, { ok: false, error: "Gagal mengambil pesanan." });
  }
}

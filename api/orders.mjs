import { getSql, missingDbEnv, method, body, send, ensureOrderSchema } from "./_shared.mjs";

export default async function handler(req, res) {
  if (!method(req, res, ["POST"])) return;

  const requestId = `ord_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  if (missingDbEnv().length) {
    console.error("CREATE_ORDER_CONFIG_ERROR", { requestId, missing: missingDbEnv() });
    return send(res, 500, { ok: false, error: "Server belum dikonfigurasi. DATABASE_URL belum tersedia." });
  }

  const data = body(req);
  const customerName = String(data.customer_name || "").trim().slice(0, 200);
  const customerPhone = String(data.customer_phone || "").trim().slice(0, 50);
  const orderType = String(data.order_type || "");
  const tableNumber = data.table_number == null ? null : String(data.table_number).trim().slice(0, 50);
  const paymentMethod = String(data.payment_method || "Cash").trim().slice(0, 50) || "Cash";
  const clientOrderId = String(data.client_order_id || "").trim().slice(0, 100) || null;
  const note = String(data.note || "").trim().slice(0, 2000);
  const items = data.items;

  if (!customerName || !customerPhone || !["Dine-in", "Takeaway"].includes(orderType)) {
    return send(res, 400, { ok: false, error: "Nama, nomor WhatsApp, dan tipe pesanan wajib diisi." });
  }
  if (orderType === "Dine-in" && !tableNumber) {
    return send(res, 400, { ok: false, error: "Nomor meja wajib diisi untuk Dine-in." });
  }
  if (!Array.isArray(items) || items.length < 1 || items.length > 100) {
    return send(res, 400, { ok: false, error: "Pesanan harus memiliki item yang valid." });
  }

  const cleanItems = items.map((item) => ({
    product_id: item?.product_id == null ? null : String(item.product_id).slice(0, 100),
    product_name: String(item?.product_name ?? item?.name ?? "").trim().slice(0, 300),
    price: Number(item?.price),
    quantity: Number(item?.quantity ?? item?.qty)
  }));

  if (cleanItems.some((i) => !i.product_name || !Number.isFinite(i.price) || i.price < 0 || i.price > 9999999999 || !Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > 1000)) {
    return send(res, 400, { ok: false, error: "Data item pesanan tidak valid." });
  }

  const total = cleanItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  if (!Number.isFinite(total) || total > 9999999999) {
    return send(res, 400, { ok: false, error: "Total pesanan tidak valid." });
  }

  try {
    // Menangani kasus database baru/empty agar POST pertama tidak gagal karena tabel belum ada.
    await ensureOrderSchema();

    const rows = await getSql()`
      WITH new_order AS (
        INSERT INTO orders (customer_name, customer_phone, order_type, table_number, payment_method, client_order_id, note, total)
        VALUES (
          ${customerName},
          ${customerPhone},
          ${orderType},
          ${orderType === "Dine-in" ? tableNumber : null},
          ${paymentMethod},
          ${clientOrderId},
          ${note},
          ${total}
        )
        ON CONFLICT (client_order_id) WHERE client_order_id IS NOT NULL DO UPDATE
          SET updated_at = orders.updated_at
        RETURNING id, created_at, total, status
      ),
      inserted_items AS (
        INSERT INTO order_items (order_id, product_id, product_name, price, quantity)
        SELECT
          new_order.id,
          item->>'product_id',
          item->>'product_name',
          (item->>'price')::numeric,
          (item->>'quantity')::integer
        FROM new_order
        CROSS JOIN jsonb_array_elements(${JSON.stringify(cleanItems)}::jsonb) AS item
      )
      SELECT id, created_at, total, status FROM new_order
    `;

    const order = rows?.[0];
    if (!order?.id) throw new Error("INSERT_ORDER_RETURNING_EMPTY");

    return send(res, 201, {
      ok: true,
      order_id: order.id,
      created_at: order.created_at,
      total: Number(order.total),
      status: order.status
    });
  } catch (error) {
    console.error("CREATE_ORDER_ERROR", {
      requestId,
      message: error?.message,
      code: error?.code,
      detail: error?.detail,
      hint: error?.hint
    });
    return send(res, 500, { ok: false, error: "Gagal menyimpan pesanan. Cek konfigurasi DATABASE_URL atau log server.", request_id: requestId });
  }
}

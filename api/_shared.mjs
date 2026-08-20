import { neon } from "@neondatabase/serverless";
import jwt from "jsonwebtoken";

export const STATUSES = ["PENDING", "CONFIRMED", "PREPARING", "READY", "COMPLETED", "CANCELLED"];

let sqlClient = null;
let orderSchemaPromise = null;

export function hasEnv(name) {
  return typeof process.env[name] === "string" && process.env[name].trim().length > 0;
}

export function missingDbEnv() {
  return hasEnv("DATABASE_URL") ? [] : ["DATABASE_URL"];
}

export function missingAdminEnv() {
  return ["JWT_SECRET", "ADMIN_USERNAME", "ADMIN_PASSWORD"].filter((name) => !hasEnv(name));
}

export function getSql() {
  if (!hasEnv("DATABASE_URL")) return null;
  if (!sqlClient) sqlClient = neon(process.env.DATABASE_URL.trim());
  return sqlClient;
}

// Membuat tabel pesanan otomatis bila schema.sql belum pernah dijalankan.
// Promise di-cache agar tidak menjalankan DDL pada setiap request.
export async function ensureOrderSchema() {
  if (orderSchemaPromise) return orderSchemaPromise;
  const sql = getSql();
  if (!sql) throw new Error("DATABASE_URL belum diatur");

  orderSchemaPromise = (async () => {
    await sql`
      CREATE TABLE IF NOT EXISTS orders (
        id BIGSERIAL PRIMARY KEY,
        customer_name TEXT NOT NULL,
        customer_phone TEXT NOT NULL,
        order_type TEXT NOT NULL CHECK (order_type IN ('Dine-in','Takeaway')),
        table_number TEXT,
        note TEXT,
        total NUMERIC(12,2) NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'PENDING'
          CHECK (status IN ('PENDING','CONFIRMED','PREPARING','READY','COMPLETED','CANCELLED')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS order_items (
        id BIGSERIAL PRIMARY KEY,
        order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        product_id TEXT,
        product_name TEXT NOT NULL,
        price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    // Backward-compatible columns for databases created by earlier ZIP versions.
    await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method TEXT`;
    await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS client_order_id TEXT`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_client_order_id ON orders(client_order_id) WHERE client_order_id IS NOT NULL`;
    await sql`CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id)`;
  })().catch((error) => {
    // Jangan menyimpan promise gagal selamanya; request berikutnya boleh mencoba lagi.
    orderSchemaPromise = null;
    throw error;
  });

  return orderSchemaPromise;
}

export function send(res, status, payload) {
  res.status(status).json(payload);
}

export function method(req, res, allowed) {
  const current = String(req.method || "GET").toUpperCase();
  if (!allowed.includes(current)) {
    res.setHeader("Allow", allowed.join(", "));
    send(res, 405, { ok: false, error: "Method tidak diizinkan." });
    return false;
  }
  return true;
}

export function body(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  if (Buffer.isBuffer(req.body)) {
    try { return JSON.parse(req.body.toString("utf8")); } catch { return {}; }
  }
  return {};
}

export function requireAdmin(req, res) {
  const header = String(req.headers?.authorization || "");
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match || !hasEnv("JWT_SECRET")) {
    send(res, 401, { ok: false, error: "Unauthorized" });
    return null;
  }
  try {
    const payload = jwt.verify(match[1], process.env.JWT_SECRET);
    if (!payload || payload.role !== "admin") throw new Error("Invalid role");
    return payload;
  } catch {
    send(res, 401, { ok: false, error: "Sesi admin tidak valid atau sudah kedaluwarsa." });
    return null;
  }
}

export function adminToken() {
  return jwt.sign(
    { role: "admin", username: process.env.ADMIN_USERNAME },
    process.env.JWT_SECRET,
    { expiresIn: "12h" }
  );
}

export function dbError(error, label) {
  console.error(label, error);
  return "Terjadi kesalahan pada server/database.";
}

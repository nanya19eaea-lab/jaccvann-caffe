import { adminToken, body, method, missingAdminEnv, send } from "../_shared.mjs";

export default function handler(req, res) {
  if (!method(req, res, ["POST"])) return;
  const missing = missingAdminEnv();
  if (missing.length) return send(res, 500, { ok: false, error: `Environment variable belum diisi: ${missing.join(", ")}` });
  const data = body(req);
  const username = String(data.username || "");
  const password = String(data.password || "");
  if (username !== process.env.ADMIN_USERNAME || password !== process.env.ADMIN_PASSWORD) {
    return send(res, 401, { ok: false, error: "Username atau password salah." });
  }
  return send(res, 200, { ok: true, token: adminToken(), username });
}

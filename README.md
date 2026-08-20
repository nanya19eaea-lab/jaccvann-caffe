# CLG Pesanan — V4 Vercel + GitHub + Neon

V4 memakai **Vercel Native Functions** di folder `api/`. Tidak memakai Express, `builds`, atau `routes` legacy.

## Struktur
- `index.html` / `clg.html` — halaman pelanggan
- `admin.html` — dashboard admin
- `api/health.mjs` — health check
- `api/orders.mjs` — membuat pesanan
- `api/admin/login.mjs` — login admin
- `api/admin/orders.mjs` — daftar pesanan
- `api/admin/orders/[id]/status.mjs` — ubah status
- `api/admin/stats.mjs` — statistik
- `schema.sql` — tabel Neon

## Deploy
1. Buat project Neon PostgreSQL.
2. Jalankan seluruh `schema.sql` di Neon SQL Editor.
3. Upload **isi folder ini** ke repository GitHub. Jangan upload folder pembungkus ZIP.
4. Import repository ke Vercel.
5. Tambahkan Environment Variables:
   - `DATABASE_URL` = connection string Neon
   - `JWT_SECRET` = secret acak panjang
   - `ADMIN_USERNAME` = username admin
   - `ADMIN_PASSWORD` = password admin
6. Deploy.
7. Tes `/api/health`.

Target health jika konfigurasi benar:
`{"ok":true,"database":"connected",...}`

## Admin
`/admin.html`

## Penting
Jangan commit `.env`. Gunakan Environment Variables Vercel.


## Perbaikan V5
- Health check hanya membutuhkan `DATABASE_URL`, sehingga diagnosis koneksi tidak gagal karena kredensial admin.
- Pembuatan order memakai satu statement SQL atomik: order dan semua item tersimpan bersama-sama atau gagal bersama-sama.
- Validasi request lebih ketat untuk mencegah data rusak.
- Parser body menangani object, string, dan Buffer.
- Endpoint admin tetap dilindungi JWT.

## Wajib sebelum deploy
1. Jalankan `schema.sql` di database Neon sampai selesai.
2. Di Vercel → Settings → Environment Variables, isi **Production**:
   - `DATABASE_URL`
   - `JWT_SECRET`
   - `ADMIN_USERNAME`
   - `ADMIN_PASSWORD`
3. Redeploy setelah menambahkan environment variables.
4. Buka `/api/health`. Harus mengembalikan `"ok":true` dan `"database":"connected"`.
5. Baru tes order dari halaman utama dan login di `/admin.html`.

Jangan memasukkan nilai placeholder dari `.env.example` apa adanya.


## Struktur GitHub FINAL

Upload **isi folder `CLG-PESANAN-V6-ORDERS-FIX/`**, bukan folder ZIP pembungkus:

```text
/
├─ index.html
├─ clg.html
├─ admin.html
├─ package.json
├─ vercel.json
├─ schema.sql
├─ .env.example
├─ .gitignore
└─ api/
   ├─ health.mjs
   ├─ orders.mjs
   ├─ _shared.mjs
   └─ admin/
      ├─ login.mjs
      ├─ stats.mjs
      └─ orders/
         ├─ index.mjs
         └─ [id]/
            ├─ index.mjs
            └─ status.mjs
```

### Alur pesanan

`index.html` / `clg.html`
→ `POST /api/orders`
→ Neon PostgreSQL (`orders` + `order_items`)
→ `admin.html`
→ `GET /api/admin/orders`

Perubahan status:
`admin.html` → `PATCH /api/admin/orders/{id}/status`

Hapus pesanan:
`admin.html` → `DELETE /api/admin/orders/{id}`

Pesanan **tidak lagi disimpan sebagai sumber utama di localStorage**. Keranjang boleh berada di browser, tetapi setelah tombol PLACE ORDER ditekan, data dikirim ke API dan disimpan di Neon sehingga dapat dilihat admin dari perangkat lain.

### Environment Variables Vercel

```text
DATABASE_URL=connection string Neon
JWT_SECRET=random-secret-panjang
ADMIN_USERNAME=username-admin
ADMIN_PASSWORD=password-admin
```

Set environment tersebut di **Vercel Project → Settings → Environment Variables** untuk Production (dan Preview jika diperlukan), lalu redeploy.

### Neon

Jalankan `schema.sql` sekali di Neon SQL Editor. API juga melakukan pengecekan schema untuk database lama dan menambahkan kolom baru yang diperlukan.

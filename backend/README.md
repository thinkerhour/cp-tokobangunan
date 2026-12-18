# Toko Bangunan Backend API

Backend Express.js untuk Sistem Manajemen Toko Bangunan.

## Stack
- Node.js v25
- Express.js
- MySQL2 (connection pool)
- JWT Authentication
- Multer (upload bukti transfer)
- bcryptjs
- cors, dotenv, express-validator

## Setup

```bash
# Install dependencies
npm install

# Copy env
cp .env.example .env
# Edit .env sesuai konfigurasi database

# Jalankan server
npm start

# Development (dengan nodemon)
npm run dev
```

## Endpoints

### Auth
| Method | Endpoint | Deskripsi | Auth |
|--------|----------|-----------|------|
| POST | /api/auth/login | Login user | - |
| POST | /api/auth/logout | Logout user | ✓ |
| GET | /api/auth/profile | Profil user aktif | ✓ |

### Produk
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | /api/products | List semua produk (+ status stok) |
| GET | /api/products/:id | Detail produk + product_units |
| POST | /api/products | Tambah produk + units |
| PUT | /api/products/:id | Update produk + units |
| DELETE | /api/products/:id | Soft delete produk |

### Kategori
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | /api/categories | List kategori |
| GET | /api/categories/:id | Detail kategori |
| POST | /api/categories | Tambah kategori |
| PUT | /api/categories/:id | Update kategori |
| DELETE | /api/categories/:id | Hapus kategori |

### Satuan
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | /api/units | List satuan |
| POST | /api/units | Tambah satuan |
| PUT | /api/units/:id | Update satuan |
| DELETE | /api/units/:id | Hapus satuan |

### Supplier
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | /api/suppliers | List supplier aktif |
| POST | /api/suppliers | Tambah supplier |
| PUT | /api/suppliers/:id | Update supplier |
| DELETE | /api/suppliers/:id | Soft delete supplier |

### Pembelian (Barang Masuk)
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | /api/purchases | List pembelian |
| GET | /api/purchases/:id | Detail pembelian + items |
| GET | /api/purchases/product/:productId | Riwayat harga beli per produk |
| POST | /api/purchases | Tambah pembelian (auto update stok) |

### Pelanggan
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | /api/customers | List pelanggan |
| POST | /api/customers | Tambah pelanggan |
| PUT | /api/customers/:id | Update pelanggan |
| DELETE | /api/customers/:id | Hapus pelanggan |

### Penjualan
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | /api/sales | List transaksi (filter: start_date, end_date, status) |
| GET | /api/sales/:id | Detail transaksi + items + payments |
| POST | /api/sales | Buat transaksi (auto kurangi stok) |
| POST | /api/sales/:id/cancel | Batalkan transaksi (rollback stok) |

### Pembayaran
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | /api/payments/sale/:saleId | Pembayaran per transaksi |
| POST | /api/payments | Tambah pembayaran (+ upload bukti transfer) |

### Stok
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | /api/stocks/low | Produk stok menipis |
| GET | /api/stocks/out | Produk stok habis |
| GET | /api/stocks/adjustments | Riwayat penyesuaian stok |
| POST | /api/stocks/adjust | Penyesuaian stok manual |

### Laporan (Owner only)
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | /api/reports/daily?date=YYYY-MM-DD | Laporan penjualan harian |
| GET | /api/reports/monthly?year=&month= | Laporan bulanan |
| GET | /api/reports/profit-margin | Margin keuntungan per produk |
| GET | /api/reports/stock-history | Riwayat masuk/keluar stok |

## Authentication
Semua endpoint (kecuali login) membutuhkan header:
```
Authorization: Bearer <token>
```

## Upload Bukti Transfer
POST `/api/payments` mendukung `multipart/form-data` dengan field `transfer_proof` (jpg/png/pdf, max 5MB).
File disimpan di folder `uploads/` dan diakses via `/uploads/<filename>`.

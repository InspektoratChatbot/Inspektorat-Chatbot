# Inspektorat Smart Assistant

Aplikasi web full-stack **Inspektorat Smart Assistant** berbasis **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, dan **Google Gemini API (`@google/genai`)** untuk mendukung pekerjaan Aparatur Sipil Negara (ASN) serta menyediakan informasi pelayanan publik yang akurat.

Aplikasi ini menggunakan pendekatan **file-based Knowledge Base** (JSON + Markdown + parser multi-format) tanpa basis data eksternal (tanpa Supabase, Firebase, MongoDB, PostgreSQL, SQLite, atau Pinecone), sehingga kompatibel penuh dengan **Vercel**.

---

## Arsitektur Utama

1. **Chat Engine (`lib/chat/engine.ts`)**: Mengelola pertanyaan pengguna, validasi input, otorisasi mode (`public` vs `internal`), pembuatan embedding pertanyaan, pemanggilan retrieval engine, penyusunan konteks ke Gemini, dan pengembalian jawaban beserta referensi sumber.
2. **Knowledge Engine (`lib/kb/*`)**: Membaca indeks `src/generated/kb-index.json`, mengelola metadata dokumen, melakukan pencarian vector *cosine similarity* di TypeScript, menyaring dokumen hanya yang berstatus `Published` dan sesuai hak akses server.
3. **Knowledge Management (`app/dashboard/*`)**: Dashboard inventaris dokumen, detail metadata & chunks, serta laporan status pemrosesan pipeline.
4. **Gemini Engine (`lib/gemini/*`)**: Integrasi resmi `@google/genai` untuk embedding (`gemini-embedding-001`, 768 dimensi) dan generasi jawaban (`gemini-2.5-flash`) dengan *system prompt* anti-halusinasi dan pertahanan *prompt injection*.

---

## Struktur Folder

```text
app/
├── api/
│   ├── auth/login/route.ts
│   ├── auth/logout/route.ts
│   ├── auth/session/route.ts
│   ├── chat/route.ts
│   ├── health/route.ts
│   └── kb/
│       ├── documents/route.ts
│       ├── documents/[id]/route.ts
│       └── processing/route.ts
├── dashboard/
│   ├── documents/[id]/page.tsx
│   ├── processing/page.tsx
│   └── page.tsx
├── login/page.tsx
├── globals.css
├── layout.tsx
└── page.tsx
components/
knowledge-base/
├── manifest.json
├── internal/
│   ├── administrasi/
│   ├── regulasi/
│   ├── sop/
│   └── template/
└── public/
    ├── faq/
    ├── pelayanan/
    └── regulasi/
lib/
├── chat/
├── gemini/
├── kb/
├── security/
├── config.ts
└── logger.ts
scripts/
├── build-knowledge-base.ts
├── extract-documents.ts
├── load-env.ts
└── validate-knowledge-base.ts
src/generated/
└── kb-index.json
tests/
types/
```

---

## Panduan Instalasi & Menjalankan Secara Lokal

### 1. Instalasi Dependensi

```bash
npm install
```

### 2. Konfigurasi Environment Variables

Salin `.env.example` menjadi `.env.local`:

```bash
cp .env.example .env.local
```

Isi variabel berikut pada `.env.local`:
- `GEMINI_API_KEY`: API key Google Gemini (hanya di server, **jangan** gunakan `NEXT_PUBLIC_`).
- `SESSION_SECRET`: String acak minimal 32 karakter untuk menandatangani cookie sesi HMAC-SHA256.
- `ADMIN_USERNAME` & `ADMIN_PASSWORD`: Kredensial peran Admin.
- `ASN_USERNAME` & `ASN_PASSWORD`: Kredensial peran ASN.

### 3. Membangun Knowledge Base Index (Lokal)

Validasi manifest & ekstraksi dokumen:

```bash
npm run kb:validate
```

Bangun indeks `src/generated/kb-index.json` dengan embedding Gemini (`gemini-embedding-001`, 768 dimensi):

```bash
npm run kb:build
```

> **Catatan**: Jika ingin menguji ekstraksi/struktur indeks tanpa memanggil Gemini API (saat `GEMINI_API_KEY` belum tersedia), gunakan `npm run kb:build -- --skip-embeddings`. Mode `unindexed` hanya untuk pratinjau dashboard/struktur dan tidak dapat digunakan untuk pencarian RAG hingga `npm run kb:build` dijalankan dengan `GEMINI_API_KEY` aktif.

### 4. Verifikasi Kode & Menjalankan Server Development

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run dev
```

Buka `http://localhost:3000`.

---

## Panduan Pengelolaan Dokumen (Knowledge Base)

Seluruh pembaruan Knowledge Base dilakukan secara lokal melalui repositori Git (tidak ada fitur upload permanen di runtime karena Vercel bersifat *stateless* tanpa database/storage persisten).

### Format Dokumen yang Didukung
- **Markdown (`.md`)** — Format utama yang direkomendasikan (mendukung penanda `[HALAMAN N]` dan heading `#`/`##`/`Pasal`/`Bagian`).
- **TXT (`.txt`)**
- **PDF (`.pdf`)** — Ekstraksi layer teks per halaman. Untuk **PDF hasil scan**, jalankan OCR offline dengan salah satu cara berikut:
  1. Simpan hasil teks OCR offline ke berkas pendamping `<nama-file>.pdf.ocr.txt` (atau atur `ocrTextPath` di `manifest.json`), **atau**
  2. Simpan gambar halaman hasil scan (`.png`/`.jpg`) ke folder `<nama-file>.pdf.pages/` dan pipeline akan menjalankan `tesseract.js` secara offline lalu menyimpan sidecar `.ocr.txt`.
- **DOCX (`.docx`)** — Menggunakan `mammoth`.
- **XLSX (`.xlsx`)** — Menggunakan `exceljs` per worksheet.

### Menambah atau Memperbarui Dokumen
1. Letakkan dokumen baru di subfolder `knowledge-base/public/...` (untuk layanan publik) atau `knowledge-base/internal/...` (untuk dokumen ASN/internal).
2. Daftarkan atau perbarui entri pada `knowledge-base/manifest.json` lengkap dengan metadata (`documentId`, `title`, `category`, `accessMode`, `documentNumber`, `version`, `effectiveDate`, `status`, `unitKerja`, `sourcePath`, `format`, `updatedAt`).
3. Pastikan `status` bernilai `"Published"` agar diindeks ke RAG aktif. Dokumen berstatus `"Draft"` atau `"Archived"` tetap tercatat di dashboard inventaris tetapi **tidak** diindeks atau digunakan oleh chatbot.
4. Jalankan:
   ```bash
   npm run kb:validate
   npm run kb:build
   ```
5. Commit perubahan dokumen, `manifest.json`, dan `src/generated/kb-index.json` ke Git lalu deploy ulang ke Vercel.

---

## Panduan Deployment ke Vercel

1. **Siapkan Indeks**: Pastikan `src/generated/kb-index.json` sudah dibangun dengan `npm run kb:build`.
   - **Deployment Publik Terpisah (Rekomendasi Keamanan Ketat)**: Jika Anda ingin men-deploy instance khusus publik tanpa menyertakan dokumen internal sama sekali di dalam bundle:
     ```bash
     KB_BUILD_SCOPE=public npm run kb:build
     ```
     Lalu atur `APP_ACCESS_SCOPE=public-only` di Environment Variables Vercel.
   - **Deployment Hybrid (Publik + Internal Terlindungi Auth)**: Gunakan `KB_BUILD_SCOPE=all` dan `APP_ACCESS_SCOPE=all`. Berkas mentah di `knowledge-base/internal/` otomatis dikecualikan oleh `.vercelignore` dan `outputFileTracingExcludes` di `next.config.ts`, sementara chunk internal di `kb-index.json` hanya diakses di server setelah verifikasi sesi ASN/Admin.
2. **Konfigurasi Environment Variables di Vercel**:
   - `GEMINI_API_KEY`
   - `GEMINI_CHAT_MODEL` (default: `gemini-2.5-flash`)
   - `GEMINI_EMBEDDING_MODEL` (default: `gemini-embedding-001`)
   - `GEMINI_EMBEDDING_DIMENSIONS` (default: `768`)
   - `SESSION_SECRET` (minimal 32 karakter acak)
   - `ADMIN_USERNAME` & `ADMIN_PASSWORD`
   - `ASN_USERNAME` & `ASN_PASSWORD`
   - `APP_ACCESS_SCOPE` (`all` atau `public-only`)
3. **Deploy**: Hubungkan repositori Git ke Vercel atau jalankan `vercel --prod`.

---

## Keterbatasan Teknis (Transparan)

1. **Rate Limiting In-Memory**: Pembatasan laju permintaan (`lib/security/rate-limit.ts`) berjalan di memori per instance serverless. Pada trafik multi-region berskala besar di Vercel, disarankan menambah lapisan **Vercel Firewall / WAF** karena aplikasi ini tidak menggunakan Redis/database eksternal.
2. **OCR PDF Hasil Scan**: `pdf-parse` membaca layer teks PDF murni. Untuk PDF hasil scan berbasis gambar tanpa layer teks, konversi halaman PDF menjadi gambar (`pdftoppm`/tool offline) atau berkas `.ocr.txt` dilakukan sebagai langkah persiapan offline sebelum `npm run kb:build`.
3. **Riwayat Percakapan Sementara**: Karena tidak ada basis data eksternal, riwayat chat hanya disimpan sementara di state peramban sesi aktif pengguna.

# 04 — Panduan Pengembangan Lokal, CI/CD, dan Deployment

Panduan ini ditujukan bagi anggota tim yang baru bergabung agar dapat langsung menjalankan proyek secara lokal, memahami alur kolaborasi Git, serta memelihara deployment produksi gratis (**Vercel + Hugging Face Spaces**).

---

## 1. Setup Pengembangan Lokal (Onboarding Tim)

### Prasyarat
- **Python 3.12** (disarankan memakai `uv` atau `venv`)
- **Node.js 20+** & **npm**
- **Git**

### Langkah 1 — Clone & Siapkan Environment Variable
```bash
git clone https://github.com/Underag3/smart-farming-cangkringan.git
cd smart-farming-cangkringan
cp .env.example .env
```
- Jika Anda tidak memiliki kunci API LLM eksternal, biarkan `LLM_API_KEY=` kosong. Backend otomatis berjalan dengan mode **fallback deterministik** sehingga seluruh fitur (Analisis Lahan, Kalkulator Biaya, Peta Kalurahan, Metodologi, dan Tanya Tani berbasis RAG lokal) tetap berfungsi.
- Untuk mengaktifkan LLM eksternal (misal Gemini OpenAI-compatible endpoint):
  - `LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/`
  - `LLM_API_KEY=<kunci-anda>`
  - `LLM_MODELS=gemini-3.1-flash-lite,gemini-4-hydrogen,gemini-3-flash-preview,gemini-3.6-flash,gemini-3.8-flash`
  - `LLM_TIMEOUT_SECONDS=10`
  - `LLM_TOTAL_BUDGET_SECONDS=30`

### Langkah 2 — Jalankan Backend (FastAPI)
```powershell
# Windows PowerShell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r apps/api/requirements.txt pytest
pip install -e . --no-deps
uvicorn apps.api.main:app --reload --host 0.0.0.0 --port 8000
```
Verifikasi di browser/terminal: `http://localhost:8000/health` (dan Swagger UI di `http://localhost:8000/docs`).

### Langkah 3 — Jalankan Frontend (Next.js)
```bash
cd apps/web
npm install
npm run dev
```
Buka `http://localhost:3000`. Secara default, [apps/web/src/lib/api.ts](../apps/web/src/lib/api.ts) akan mengarah ke `NEXT_PUBLIC_API_URL` jika diisi di `apps/web/.env.local`, atau fallback ke `<hostname>:8000`.

> Catatan jika port `3000` dipakai proyek lain: jalankan `npm run dev -- -p 3001` dan pastikan `CORS_ORIGINS` di `.env` mencantumkan `http://localhost:3001`.

---

## 2. Pengujian & Checklist Sebelum Pull Request

Setiap perubahan wajib lolos seluruh pengecekan lokal berikut sebelum di-push:

```bash
# 1. Uji unit, kontrak API, dan evaluasi RAG (21 test)
pytest -v

# 2. Pastikan integritas artefak KMeans & Cost_Data
python ml/verify_artifacts.py

# 3. Cek tipe TypeScript & build produksi Next.js
cd apps/web
npx tsc --noEmit
npm run build
```

---

## 3. Alur Kolaborasi Git & CI/CD

Branch `main` dilindungi oleh **Branch Protection Rule** (`Require a pull request before merging` + `Require status checks to pass before merging`):

1. **Selalu buat branch baru dari `main`:**
   ```bash
   git checkout main
   git pull origin main
   git checkout -b feat/nama-fitur
   ```
2. **Jangan pernah commit file sensitif/mentah:** `.env`, `apps/web/.env.local`, `*.xlsx`, `*.db` sudah ditahan di `.gitignore`.
3. **Push branch dan buat Pull Request (PR) ke `main` di GitHub.**
4. **GitHub Actions ([.github/workflows/ci-cd.yml](../.github/workflows/ci-cd.yml)) otomatis menjalankan:**
   - Job `Backend Tests & Artifacts`: `pytest -v` dan `python ml/verify_artifacts.py`.
   - Job `Frontend Typecheck & Production Build`: `npx tsc --noEmit` dan `npm run build` di `apps/web`.
5. Setelah dua status check hijau dan PR di-**Merge** ke `main`:
   - **Vercel** otomatis membangun ulang frontend dari folder `apps/web`.
   - **GitHub Actions** menjalankan job `deploy-huggingface-api`, merakit bundle bersih (`apps/api/`, `packages/`, `pyproject.toml`, `apps/api/requirements.txt`, `deploy/huggingface/README.md`, `deploy/huggingface/app.py`) dan mem-push ke Hugging Face Space via secret `HF_TOKEN` dan `HF_SPACE_ID`.

---

## 4. Arsitektur Produksi (Vercel + Hugging Face Spaces)

### A. Backend di Hugging Face Spaces (`sdk: gradio`)
Karena Hugging Face mewajibkan paket berbayar untuk Docker Space murni, backend dijalankan gratis memakai **Gradio SDK** ([deploy/huggingface/README.md](../deploy/huggingface/README.md) & [deploy/huggingface/app.py](../deploy/huggingface/app.py)) yang membungkus FastAPI `apps.api.main:app`:
- `os.environ["GRADIO_SSR_MODE"] = "false"` dan `ssr_mode=False` diset eksplisit agar proses Node SSR Gradio tidak merebut port `7860`.
- `SQLITE_DB_PATH` diarahkan ke `/tmp/telemetry.db` karena filesystem Space di luar `/tmp` bersifat sementara/terbatas.
- Route `/` menampilkan panel cek status Gradio, sementara seluruh endpoint REST tetap berada di `/health`, `/api/v1/*`, dan `/docs`.

**Variabel & Secret di Hugging Face Space (`Settings → Variables and secrets`):**
- **Secret:** `LLM_API_KEY`
- **Variables:**
  - `LLM_BASE_URL` = `https://generativelanguage.googleapis.com/v1beta/openai/`
  - `LLM_MODEL` = `gemini-3.1-flash-lite`
  - `LLM_MODELS` = `gemini-3.1-flash-lite,gemini-4-hydrogen,gemini-3-flash-preview,gemini-3.6-flash,gemini-3.8-flash`
  - `LLM_TIMEOUT_SECONDS` = `10`
  - `CORS_ORIGINS` = `https://smartfarm.us.ci,https://smart-farming-cangkringan.vercel.app` *(tanpa `/` di akhir)*
  - `CORS_ORIGIN_REGEX` = `https://.*\.vercel\.app`

### B. Frontend di Vercel
- **Domain Produksi:** `https://smartfarm.us.ci`
- **Root Directory:** `apps/web`
- **Framework Preset:** `Next.js` *(bukan `Services`)*
- **Environment Variable:** `NEXT_PUBLIC_API_URL` = Direct URL Hugging Face Space (`https://<username>-<space>.hf.space`, **tanpa `/` di akhir**).

---

## 5. Pemecahan Masalah Umum (*Troubleshooting*)

| Gejala | Penyebab Utama | Solusi |
|---|---|---|
| Browser menampilkan `Failed to fetch` di Vercel | `CORS_ORIGINS` di HF Space memakai `/` di akhir atau `NEXT_PUBLIC_API_URL` salah/kosong | Pastikan `CORS_ORIGINS` dan `NEXT_PUBLIC_API_URL` tanpa `/` di akhir; setelah mengubah env di Vercel, lakukan **Redeploy**. |
| Chat error timeout / `signal is aborted` | Backend HF Space baru bangun (*cold start*) atau routing banyak model melebihi anggaran waktu | Pastikan `LLM_TIMEOUT_SECONDS=10` dan `LLM_TOTAL_BUDGET_SECONDS=30` di backend; tunggu beberapa detik lalu kirim ulang. |
| Hugging Face Space error `address already in use` pada `7860` | Mode SSR Gradio (Node) aktif atau uvicorn binding ganda | Pastikan memakai [deploy/huggingface/app.py](../deploy/huggingface/app.py) yang menonaktifkan `GRADIO_SSR_MODE=false` & `ssr_mode=False`. |
| `uvicorn` lokal gagal import `apps.api.main` | Salah memakai titik `apps.api.main.app` alih-alih titik dua, atau belum `pip install -e .` | Jalankan `uvicorn apps.api.main:app --reload --port 8000` dari root folder repositori. |

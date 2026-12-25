# 01 — Arsitektur Sistem dan Alur Data

Dokumen ini menjelaskan arsitektur teknis **TaniCerdas Cangkringan v2.0**, pembagian modul monorepo, serta bagaimana data mengalir dari dataset sumber hingga antarmuka pengguna dan deployment produksi.

---

## 1. Gambaran Umum Arsitektur

TaniCerdas Cangkringan memakai arsitektur **decoupled monorepo** yang memisahkan frontend web (Next.js) dan backend komputasi/AI (FastAPI Python):

```text
+-----------------------------------+        HTTPS (JSON + CORS)        +------------------------------------------+
|  Frontend Web (Vercel)            |  ------------------------------>  |  Backend API (Hugging Face Gradio Space) |
|  apps/web (Next.js 16 App Router) |  <------------------------------  |  apps/api + packages/{agronomy,rag}      |
+-----------------------------------+                                   +------------------------------------------+
                                                                               |                    |
                                                                               v                    v
                                                                   apps/api/artifacts/       packages/rag/knowledge_base/
                                                                   (KMeans, Scaler, JSON)    (6 file Markdown kurasi)
                                                                               |
                                                                               v
                                                                   SQLite Telemetry (/tmp/telemetry.db di cloud)
```

### Mengapa Dipisah Seperti Ini?
1. **Frontend (`apps/web`)** berjalan optimal sebagai aplikasi statis + interaktif di **Vercel** (memanfaatkan CDN global, App Router, dan Tailwind CSS).
2. **Backend (`apps/api` + `packages/`)** membutuhkan runtime Python 3.12 dengan pustaka ilmiah (`scikit-learn`, `joblib`, `numpy`, `rank-bm25`, `openai`) sehingga dijalankan pada container/Space Python di **Hugging Face Spaces (Gradio SDK)** yang membungkus FastAPI lewat `gr.mount_gradio_app`.

---

## 2. Struktur Direktori & Tanggung Jawab Modul

```text
smart_cangkringan/
├── AGENTS.md                        # Kontrak aturan anti-halusinasi untuk AI/LLM
├── README.md                        # Ringkasan proyek & indeks dokumentasi
├── pyproject.toml                   # Definisi paket Python ("packages*", "apps*") & pytest
├── .env.example                     # Template environment variable lokal
├── docker-compose.yml               # Orkestrasi container lokal (api:8000, web:3000)
├── .github/
│   └── workflows/
│       └── ci-cd.yml                # CI (pytest, verify_artifacts, tsc, next build) + CD HF Space
│
├── apps/
│   ├── api/                         # Layanan HTTP REST FastAPI
│   │   ├── main.py                  # Entrypoint FastAPI, CORS, lifespan warmup, health routes
│   │   ├── schemas.py               # Skema validasi request Pydantic v2
│   │   ├── requirements.txt         # Dependensi runtime API (tanpa pandas agar ringan)
│   │   ├── Dockerfile               # Image Docker Python 3.12 (uid 1000, port dinamis)
│   │   ├── routers/
│   │   │   ├── land.py              # GET /segments, POST /land/analyze
│   │   │   ├── cost.py              # GET /costs, POST /cost/estimate
│   │   │   ├── regions.py           # GET /regions, GET /audit
│   │   │   └── chat.py              # POST /chat, POST /feedback
│   │   ├── artifacts/               # Artefak hasil training & audit (sumber kebenaran runtime)
│   │   │   ├── model_segmentasi.joblib
│   │   │   ├── scaler_segmentasi.joblib
│   │   │   ├── profil_segmen.json
│   │   │   └── data_ringkas.json
│   │   └── storage/
│   │       └── telemetry.py         # Penyimpanan anonim chat & rating ke SQLite (zero PII)
│   │
│   └── web/                         # Aplikasi Frontend Next.js 16 (TypeScript + Tailwind)
│       ├── next.config.mjs          # Kondisional standalone (Docker) vs standard (Vercel)
│       ├── package.json
│       └── src/
│           ├── lib/
│           │   ├── api.ts           # HTTP client fetch + timeout 75s + handling error
│           │   ├── types.ts         # Kontrak tipe TypeScript selaras API FastAPI
│           │   └── whatsapp.ts      # Pembentuk tautan wa.me untuk berbagi ringkasan lahan
│           ├── components/
│           │   ├── AppShell.tsx     # Header navigasi ala Apple + footer + pertanyaan cepat
│           │   ├── HeroSection.tsx  # Hero sticky parallax Gunung Merapi
│           │   ├── ChatAtelier.tsx  # Antarmuka tanya-jawab Tanya Tani + contoh soal
│           │   ├── BlurReveal.tsx   # Animasi kemunculan konten saat scroll
│           │   ├── DisclaimerBanner.tsx
│           │   └── SmoothScrollProvider.tsx
│           └── app/
│               ├── page.tsx                 # Beranda (/): Hero, Layanan, Chat, Segmen, Komoditas
│               ├── analisis-lahan/page.tsx  # Kalkulator kesesuaian 6 komoditas & segmen A/B/C
│               ├── kalkulator-biaya/page.tsx# Kalkulator RAB & titik impas (BEP)
│               ├── peta-kalurahan/page.tsx  # Peta SVG koordinat 100 lahan & klimatologi
│               └── metodologi/page.tsx      # Transparansi audit data & alasan penolakan model
│
├── packages/                        # Logika domain Python murni (reusable & teruji unit test)
│   ├── agronomy/
│   │   ├── artifacts.py             # Loader cache (@lru_cache) untuk JSON & Joblib
│   │   ├── land_analyzer.py         # KMeans prediction, partial distance, OOD guard, WA summary
│   │   ├── suitability.py           # Diagnosis tanah + skoring 6 komoditas (aturan Kementan/BSIP)
│   │   └── cost_calculator.py       # Skala biaya proporsional & BEP terhadap acuan BPS
│   └── rag/
│       ├── retriever.py             # Hybrid BM25Okapi + char/word TF-IDF dengan RRF
│       ├── tools.py                 # 3 fungsi tool deterministik + heuristic fallback dispatcher
│       ├── chat_service.py          # Orkestrasi RAG, multi-model routing, budget waktu & fallback
│       └── knowledge_base/          # 6 dokumen Markdown referensi terkurasi
│
├── ml/
│   ├── train_and_export.py          # Reproduksi model KMeans & ekstrak data_ringkas.json dari Excel
│   └── verify_artifacts.py          # Pengecekan integritas centroid & checksum Cost_Data
│
├── deploy/
│   └── huggingface/
│       ├── README.md                # Metadata Hugging Face Space (sdk: gradio, python 3.12)
│       └── app.py                   # Pembungkus FastAPI + Gradio pada port 7860 tanpa Node SSR
│
├── docs/                            # Dokumentasi proyek & panduan demo/PRD
└── tests/                           # 21 test suite pytest (unit, API contract, RAG & routing)
```

---

## 3. Alur Data End-to-End

### A. Alur Offline (Training & Audit Sekali Jalan)
1. Dataset mentah Excel (`Smart_Farming_Cangkringan_Sleman_2022_2026.xlsx`, tidak masuk Git) diproses oleh [ml/train_and_export.py](../ml/train_and_export.py).
2. Skrip tersebut:
   - Melatih `StandardScaler` + `KMeans(n_clusters=3, random_state=42, n_init=20)` hanya pada 4 fitur biofisik (`elevation_m`, `soil_ph`, `organic_carbon`, `NDVI`).
   - Memetakan label klaster mentah secara deterministik menjadi kunci kanonik **A**, **B**, **C** berdasarkan rata-rata elevasi dan NDVI.
   - Mengukur *silhouette score* 4 fitur (`0,2233`) vs 5 fitur lama (`0,1689`).
   - Mengaudit sheet `Planting_Harvest`, `ML_Dataset`, `Price_Data`, `Weather_Data`, `Pest_Data`, dan `Cost_Data`, lalu menyimpannya ke [apps/api/artifacts/data_ringkas.json](../apps/api/artifacts/data_ringkas.json) dan [apps/api/artifacts/profil_segmen.json](../apps/api/artifacts/profil_segmen.json).
3. Verifikasi dijalankan lewat `python ml/verify_artifacts.py` untuk memastikan setiap centroid klaster memprediksi segmennya sendiri dan jumlah rincian biaya cocok 100%.

### B. Alur Runtime (Saat Pengguna Mengakses Website)
1. **Startup Backend (`lifespan` di `apps/api/main.py`):**
   - Menginisialisasi tabel SQLite `chat_logs` dan `chat_feedback`.
   - Memuat ke memori (`lru_cache`): model K-Means, scaler, profil segmen, ringkasan data, serta indeks Hybrid RAG dari 6 file `.md`.
2. **Halaman Analisis Lahan (`/analisis-lahan`):**
   - Pengguna mengirim `elevation_m`, `soil_ph`, `organic_carbon`, `ndvi`, `area_ha`, dan `irrigation` ke `POST /api/v1/land/analyze`.
   - Backend memeriksa *Out-of-Distribution* terhadap batas observasi 100 lahan sampel (`feature_bounds`), memprediksi segmen terdekat (A/B/C), menjalankan diagnosis tanah berbasis aturan, menghitung skor 0–100 untuk 6 komoditas beserta estimasi modal sesuai `area_ha`, dan menyusun teks siap bagikan ke WhatsApp.
3. **Halaman Kalkulator Biaya (`/kalkulator-biaya`):**
   - Saat dibuka, mengambil baseline 6 komoditas dan benchmark BPS lewat `GET /api/v1/costs`.
   - Setiap perubahan komoditas, luas (`ha` atau konversi `m²`), atau target panen opsional memanggil `POST /api/v1/cost/estimate` untuk menghitung biaya benih, pupuk, pestisida, tenaga kerja, persentase komponen, dan harga impas (BEP).
4. **Halaman Tanya Tani (`/` bagian `#tanya-tani`):**
   - Pengguna mengirim pertanyaan ke `POST /api/v1/chat` beserta maksimal 6 riwayat pesan terakhir dan `land_context` opsional.
   - `retriever.py` mengambil 4 potongan dokumen paling relevan (BM25 + TF-IDF *Reciprocal Rank Fusion*).
   - `chat_service.py` mencoba memanggil LLM yang dikonfigurasi (`LLM_MODELS`) dengan *tool calling* deterministik dalam batas waktu `LLM_TOTAL_BUDGET_SECONDS` (default 30 detik).
   - Jika seluruh model LLM gagal, rate-limited, atau `LLM_API_KEY` kosong, sistem otomatis beralih ke mode **fallback deterministik** tanpa error ke pengguna.
   - Log interaksi dicatat anonim ke SQLite (jika penulisan SQLite gagal, respons chat tetap dikirim dengan aman).

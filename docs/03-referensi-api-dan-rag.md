# 03 — Referensi API REST & Arsitektur Hybrid RAG

Dokumen ini merinci seluruh kontrak endpoint backend FastAPI ([apps/api/main.py](../apps/api/main.py)), skema validasi Pydantic v2 ([apps/api/schemas.py](../apps/api/schemas.py)), serta cara kerja sistem tanya-jawab Hybrid RAG + Tool-Calling di `packages/rag/`.

---

## 1. Daftar Endpoint API

### A. Readiness & Kesehatan Sistem
- **`GET /`** *(di `apps/api/main.py`, pada Hugging Face Space digantikan oleh panel Gradio via `deploy/huggingface/app.py`)*
  - Mengembalikan metadata ringkas: `{"status": "ok", "service": "TaniCerdas Cangkringan API", "version": "2.0.0", "health": "/health", "docs": "/docs"}`.
- **`GET /health` dan `GET /api/v1/health`**
  - Mengembalikan status kesiapan model ML, jumlah chunk RAG, status API key LLM, dan *silhouette score* model:
  ```json
  {
    "status": "ok",
    "ml_model_loaded": true,
    "rag_chunks_loaded": 21,
    "llm_configured": true,
    "model_silhouette": 0.2233
  }
  ```

### B. Segmentasi & Analisis Lahan ([apps/api/routers/land.py](../apps/api/routers/land.py))
- **`GET /api/v1/segments`**
  - Mengembalikan isi [profil_segmen.json](../apps/api/artifacts/profil_segmen.json) (profil segmen A/B/C, centroid, `feature_bounds`, serta disclaimer).
- **`POST /api/v1/land/analyze`**
  - Body request (`LandAnalyzeRequest`):
    - `elevation_m`: float (`0` s.d. `3000`, wajib)
    - `soil_ph`: float (`0` s.d. `14`, wajib)
    - `organic_carbon`: float (`0` s.d. `20`, wajib)
    - `ndvi`: float (`-1` s.d. `1`, wajib)
    - `area_ha`: float (`> 0` s.d. `100`, default `1.0`)
    - `irrigation`: `"Teknis" | "Semi Teknis" | "Tadah Hujan" | null` (opsional)
  - Response:
    - `exploratory_segment` (ID `A`/`B`/`C`, jarak terstandarisasi ke centroid, rekomendasi fokus, disclaimer)
    - `ood_warnings` (peringatan bila input berada di luar rentang observasi 100 lahan sampel Cangkringan)
    - `soil_diagnosis` (status & rekomendasi pH, C-organik, NDVI, dan elevasi)
    - `commodity_suitability` (skor `0–100`, tier, alasan, dan estimasi biaya untuk `area_ha` bagi 6 komoditas)
    - `whatsapp_summary` (ringkasan teks siap kirim ke WhatsApp)

### C. Biaya Usaha Tani & Titik Impas ([apps/api/routers/cost.py](../apps/api/routers/cost.py))
- **`GET /api/v1/costs`**
  - Mengembalikan rincian biaya per hektar (`Cost_Data`) untuk 6 komoditas, `official_bps_benchmarks`, serta `price_rejection_note`.
- **`POST /api/v1/cost/estimate`**
  - Body request (`CostEstimateRequest`):
    - `commodity`: string (`2–60` karakter; mendukung alias lokal seperti `"brambang"` → `"Bawang Merah"`, `"lombok"` → `"Cabai Merah"`, `"gabah"`/`"beras"` → `"Padi"`, `"salak"` → `"Salak Pondoh"`)
    - `area_ha`: float (`> 0` s.d. `100`, default `1.0`)
    - `target_yield_ton_per_ha`: float (`> 0` s.d. `100`, opsional — bila diisi, backend menghitung `break_even_price_rp_per_kg`)
  - Error `422`: bila `commodity` tidak dikenal (contoh `"Bawang Putih"` atau `"Cabai Rawit"` ditolak secara eksplisit agar tidak salah mencocokkan `"bawang"` / `"cabai"`).

### D. Profil Wilayah, Cuaca, Hama, dan Audit ([apps/api/routers/regions.py](../apps/api/routers/regions.py))
- **`GET /api/v1/regions`**
  - Mengembalikan `dataset_meta`, ringkasan `regions` (5 kalurahan), `sample_plots` (100 titik koordinat anonim `CGK001–CGK100`), `weather_summary` (60 bulan), dan `pest_summary` (30 baris).
- **`GET /api/v1/audit`**
  - Mengembalikan ringkasan clustering (`silhouette_4feat` `0,2233` vs `silhouette_5feat_legacy` `0,1689`), temuan audit (`planting_harvest`, `yield_prediction_rejection`, `price_data_rejection`, `official_bps_benchmarks`), dan `pest_summary`.

### E. Asisten Chat & Feedback ([apps/api/routers/chat.py](../apps/api/routers/chat.py))
- **`POST /api/v1/chat`**
  - Body request (`ChatRequest`):
    - `question`: string (`2–600` karakter, wajib)
    - `history`: list `ChatMessage` (maksimal `10` item; `role` hanya `"user"` atau `"assistant"`, `content` `1–2000` karakter; 6 pesan terakhir dikirim ke LLM)
    - `land_context`: objek `LandContextInput` opsional (`extra="forbid"` — kunci sembarang akan ditolak `422` demi mencegah *prompt injection*).
  - Response:
    - `message_id`, `answer`, `citations`, `tools_used`, `retrieved_chunks`, `mode` (`"llm"` atau `"fallback"`), `model_used` (nama model atau `null` saat fallback).
- **`POST /api/v1/feedback`**
  - Body request (`FeedbackRequest`): `message_id`, `rating` (`1` atau `-1`), `comment` (maks `300` karakter). Disimpan anonim ke SQLite (`apps/api/storage/telemetry.py`).

---

## 2. Arsitektur Hybrid RAG (`packages/rag/`)

Sistem chat dirancang agar **angka tidak pernah dikarang oleh LLM**:

### A. Retrieval Leksikal Hibrida ([packages/rag/retriever.py](../packages/rag/retriever.py))
1. Membaca 6 dokumen Markdown kurasi di [packages/rag/knowledge_base/](../packages/rag/knowledge_base/):
   - `biaya.md`
   - `hama_dan_cuaca.md`
   - `harga_acuan_bps.md`
   - `kalurahan.md`
   - `panduan_budidaya.md`
   - `segmen.md`
2. Memecah tiap dokumen berdasarkan heading `##` / `###` dengan frontmatter sumber (`sumber: ...`).
3. Menormalisasi teks dan memperluas sinonim domain lokal (mis. `lombok` → `cabai merah`, `brambang` → `bawang merah`, `modal`/`ongkos` → `biaya`, `desa` → `kalurahan`).
4. Menggabungkan dua penilai:
   - `BM25Okapi` (berbasis token ter-normalisasi + stopword filtering)
   - `TfidfVectorizer(ngram_range=(1, 2))` + *cosine similarity*
5. Menggabungkan peringkat dengan **Reciprocal Rank Fusion (RRF)** (`k_rrf = 60.0`), menyaring noise (`bm25_val < 1.5 and tfidf_val < 0.12`), dan mengembalikan `top_k = 4` potongan paling relevan.

### B. Tool-Calling Deterministik ([packages/rag/tools.py](../packages/rag/tools.py))
LLM dibekali 3 tool deterministik (maksimal 3 putaran tool-call per pertanyaan):
1. `calculate_farming_cost(commodity, area_ha, target_yield_ton_per_ha)` → menghitung rincian RAB eksak dari `Cost_Data`.
2. `analyze_land_partial(elevation_m, soil_ph, organic_carbon, ndvi, irrigation)` → memperkirakan segmen terdekat dari parameter parsial menggunakan jarak z-score standar.
3. `get_region_or_pest_summary(desa, topic)` → mengambil ringkasan terverifikasi 5 kalurahan, cuaca, catatan hama, atau benchmark BPS.

Jika LLM tidak aktif atau gagal, `heuristic_tool_dispatch` menjalankan deteksi aturan berbasis kata kunci sehingga jawaban fallback tetap memakai angka eksak dari tool.

### C. Multi-Model Routing, Cooldown, & Budget Waktu ([packages/rag/chat_service.py](../packages/rag/chat_service.py))
- Mendukung banyak model melalui `LLM_MODELS` (dipisah koma) atau fallback daftar default Gemini (`gemini-3.1-flash-lite`, `gemini-4-hydrogen`, `gemini-3-flash-preview`, `gemini-3.6-flash`, `gemini-3.8-flash`).
- Jika satu model mengembalikan error (429 rate limit, 404, 5xx, timeout), model tersebut ditandai **cooldown** di memori (`120s` untuk limit/quota, `300s` untuk 404, `60s` untuk 5xx/timeout, `30s` lainnya) dan request langsung dialihkan ke model berikutnya.
- **Anggaran Waktu Total (`LLM_TOTAL_BUDGET_SECONDS`, default `30` detik):** Mencegah request menunggu semua model timeout berurutan terlalu lama; begitu sisa waktu `<= 1.5` detik, sistem langsung beralih ke `_build_fallback_answer` sebelum batas timeout frontend (`75` detik di [apps/web/src/lib/api.ts](../apps/web/src/lib/api.ts)) terlampaui.
- **Prompt Guardrail:** `SYSTEM_PROMPT` melarang keras penggunaan `Price_Data`, melarang prediksi tonase panen, mewajibkan penyebutan sumber `[...]`, serta melarang sintaks LaTeX `$R^2$` (wajib Unicode `R²`, `m²`, `°C`).

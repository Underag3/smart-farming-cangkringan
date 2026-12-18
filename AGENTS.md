# AGENTS.md — Panduan Konteks & Anti-Halusinasi untuk AI / LLM

Dokumen ini adalah **kontrak kerja wajib** bagi setiap AI/LLM coding assistant (Antigravity, Codex, Claude Code, Cursor, Copilot, Gemini, dll.) yang membaca, menganalisis, memodifikasi kode, atau membantu menyusun laporan untuk repositori **TaniCerdas Cangkringan**.

---

## 1. Aturan Anti-Halusinasi & Integritas Ilmiah (WAJIB DIPATUHI)

1. **Jangan pernah mengarang angka atau fakta proyek.** Semua angka statistik, biaya tanam, koordinat, evaluasi ML, dan profil kalurahan **wajib merujuk** ke file artefak aktual di:
   - [apps/api/artifacts/data_ringkas.json](apps/api/artifacts/data_ringkas.json)
   - [apps/api/artifacts/profil_segmen.json](apps/api/artifacts/profil_segmen.json)
   - [packages/rag/knowledge_base/](packages/rag/knowledge_base/)
   - [docs/02-audit-data-ml-dan-batasan-ilmiah.md](docs/02-audit-data-ml-dan-batasan-ilmiah.md)
2. **DILARANG mengklaim sistem dapat memprediksi hasil panen (ton/ha).**
   - Uji pada `ML_Dataset` (300 baris) menunjukkan performa buruk (`LinearRegression` $R^2 = 0{,}0071$, `RandomForestRegressor` $R^2 = -0{,}0756$).
   - Karena itu, fitur prediksi tonase panen **sengaja dinonaktifkan**. Jangan menambahkan endpoint/komponen UI yang memprediksi hasil panen otomatis tanpa dataset baru yang valid.
3. **DILARANG menggunakan `Price_Data` untuk menghitung keuntungan/laba.**
   - `Price_Data` (360 baris) memiliki rentang harga simulasi tidak realistis (`Rp 5.123–89.975/kg`, rata-rata per komoditas `Rp 41.827–52.082/kg`).
   - Pembanding harga resmi yang sah hanya `official_bps_benchmarks` (`Harga Gabah 2025 Rp 7.081/kg`, `HPP GKP Rp 6.500/kg`, `HPP Jagung Rp 5.500/kg`, `Produktivitas Padi Riil 4,635 t/ha`).
4. **Segmentasi K-Means (`A`, `B`, `C`) bersifat EKSPLORATIF, bukan klasifikasi mutlak.**
   - Nilai *silhouette score* adalah `0,2233` (4 fitur biofisik: `elevation_m`, `soil_ph`, `organic_carbon`, `ndvi`), meningkat dari model 5 fitur lama (`0,1689`) setelah `area_ha` dipisahkan.
   - Setiap interpretasi atau laporan wajib menyertakan bahwa hasil merupakan panduan awal sebelum verifikasi Penyuluh Pertanian Lapangan (PPL).
5. **Data hama (`30` baris) tidak cukup untuk sistem peringatan dini otomatis.**
   - Bahkan terdapat 5 baris `"Tidak Ada"` dengan label keparahan (`Medium: 3, High: 1, Low: 1`). Perlakukan hanya sebagai catatan historis deskriptif.
6. **Jangan mengubah kode yang belum dibaca, dan jangan mengklaim tes lulus sebelum benar-benar menjalankannya.**

---

## 2. Peta Sumber Kebenaran (*Single Source of Truth*)

| Kebutuhan | Lokasi File Sebenarnya | Catatan |
|---|---|---|
| Entrypoint Backend FastAPI | `apps/api/main.py` | CORS, lifespan warmup, `GET /`, `GET /health`, `GET /api/v1/health` |
| Validasi Input / Schema API | `apps/api/schemas.py` | Pydantic v2 (`extra="forbid"` pada `LandContextInput`) |
| Endpoint Analisis Lahan | `apps/api/routers/land.py` | `/api/v1/segments`, `/api/v1/land/analyze` |
| Endpoint Biaya & BEP | `apps/api/routers/cost.py` | `/api/v1/costs`, `/api/v1/cost/estimate` |
| Endpoint Wilayah, Cuaca, Audit | `apps/api/routers/regions.py` | `/api/v1/regions`, `/api/v1/audit` |
| Endpoint Chat & Feedback | `apps/api/routers/chat.py` | `/api/v1/chat`, `/api/v1/feedback` |
| Logika ML Segmentasi & OOD | `packages/agronomy/land_analyzer.py` | `analyze_land`, `analyze_land_partial`, `check_ood_warnings` |
| Aturan Kesesuaian 6 Komoditas | `packages/agronomy/suitability.py` | `CROP_RULES`, `diagnose_soil`, `score_commodities` |
| Kalkulator Biaya & BEP | `packages/agronomy/cost_calculator.py` | `estimate_farming_cost`, `normalize_commodity_name` |
| Hybrid RAG & Routing LLM | `packages/rag/chat_service.py` | Multi-model routing + cooldown + `LLM_TOTAL_BUDGET_SECONDS` + fallback |
| Pencarian BM25 + TF-IDF (RRF) | `packages/rag/retriever.py` | Mengindeks `packages/rag/knowledge_base/*.md` |
| Tool Calling Deterministik | `packages/rag/tools.py` | `OPENAI_TOOLS`, `execute_tool`, `heuristic_tool_dispatch` |
| Telemetri Anonim SQLite | `apps/api/storage/telemetry.py` | Zero PII; default `telemetry.db` atau `/tmp/telemetry.db` |
| Training & Export Artefak ML | `ml/train_and_export.py` | Membutuhkan file Excel mentah lokal (`*.xlsx`) |
| Verifikasi Artefak ML | `ml/verify_artifacts.py` | Validasi centroid A/B/C & checksum `Cost_Data` |
| Klien API Frontend | `apps/web/src/lib/api.ts` | Memakai `NEXT_PUBLIC_API_URL`, timeout 75s + error ramah |
| Halaman Frontend (Next.js 14) | `apps/web/src/app/**/page.tsx` | `/`, `/analisis-lahan`, `/kalkulator-biaya`, `/peta-kalurahan`, `/metodologi` |
| Komponen Chat UI | `apps/web/src/components/ChatAtelier.tsx` | Menjaga pesan, tipe animasi, sitasi, dan feedback |
| Entrypoint Hugging Face Space | `deploy/huggingface/app.py` | Gradio SDK + `gr.mount_gradio_app` + `GRADIO_SSR_MODE=false` |
| Pipeline CI/CD GitHub | `.github/workflows/ci-cd.yml` | `backend-check`, `frontend-check`, dan deploy otomatis ke HF Space |

---

## 3. Perintah Verifikasi Wajib

Jalankan perintah berikut sebelum mengajukan Pull Request atau mengklaim perubahan selesai:

```bash
# Backend (dari root repo, gunakan .venv)
pytest -v
python ml/verify_artifacts.py

# Frontend (dari apps/web)
npx tsc --noEmit
npm run build
```

---

## 4. Aturan Keamanan, Git, dan Kolaborasi

- **DILARANG keras meng-commit atau mem-push**: `.env`, `apps/web/.env.local`, `*.xlsx`, `*.db`, `*.pem`, `*.key`, atau kunci API apa pun (`LLM_API_KEY`, `HF_TOKEN`).
- **DILARANG push langsung ke `main`.** Branch `main` dilindungi Branch Protection; gunakan branch fitur (`feat/...`, `fix/...`, `docs/...`) dan buka Pull Request ke `main`.
- **Jangan mengubah isi artefak `apps/api/artifacts/*` secara manual.** Seluruh artefak dihasilkan secara deterministik melalui `ml/train_and_export.py` dan harus diverifikasi dengan `ml/verify_artifacts.py`.
- Jika menulis laporan atau dokumentasi baru, baca terlebih dahulu [docs/01-arsitektur-dan-alur-data.md](docs/01-arsitektur-dan-alur-data.md), [docs/02-audit-data-ml-dan-batasan-ilmiah.md](docs/02-audit-data-ml-dan-batasan-ilmiah.md), [docs/03-referensi-api-dan-rag.md](docs/03-referensi-api-dan-rag.md), dan [docs/04-panduan-pengembangan-dan-deploy.md](docs/04-panduan-pengembangan-dan-deploy.md).

# 02 — Audit Data, Evaluasi Machine Learning, dan Batasan Ilmiah

Dokumen ini merupakan **referensi utama untuk pembuatan laporan akademik/program** dan **pagar pembatas ilmiah bagi AI/LLM**. Seluruh angka di bawah ini diambil langsung dari artefak teraudit di [apps/api/artifacts/data_ringkas.json](../apps/api/artifacts/data_ringkas.json), [apps/api/artifacts/profil_segmen.json](../apps/api/artifacts/profil_segmen.json), serta implementasi kode di `packages/agronomy/`.

---

## 1. Ringkasan Dataset Wilayah Cangkringan

Sumber dataset utama: `Smart_Farming_Cangkringan_Sleman_2022_2026.xlsx` (file mentah tidak dimasukkan ke Git demi kebersihan repo).

- **Jumlah sampel lahan:** `100` lahan
- **Total luas terdata:** `108,7 ha` (rentang per lahan `0,21–2,0 ha`, rata-rata `1,087 ha`)
- **Rentang elevasi:** `451–899 m dpl` (rata-rata `671,47 m`)
- **Jenis tanah dominan:** `Regosol Vulkanik Merapi`
- **Rentang pH tanah:** `5,54–6,80` (rata-rata `6,207`)
- **Rentang C-organik:** `1,51–3,48%` (rata-rata `2,487%`)
- **Rentang NDVI:** `0,459–0,887` (rata-rata `0,697`)
- **Batas koordinat sampel:** Lintang `-7,679267` s.d. `-7,600359`, Bujur `110,402157` s.d. `110,478311`

### Profil 5 Kalurahan

| Kalurahan | Jumlah Lahan | Total Luas (ha) | Rata-rata Elevasi (m) | Rata-rata pH | Rata-rata C-Organik (%) | Rata-rata NDVI | Irigasi (Teknis / Semi Teknis / Tadah Hujan) |
|---|---:|---:|---:|---:|---:|---:|---|
| **Umbulharjo** | 26 | 27,93 | 646,7 | 6,14 | 2,40 | 0,695 | 7 / 10 / 9 |
| **Argomulyo** | 24 | 24,40 | 678,9 | 6,16 | 2,60 | 0,714 | 11 / 7 / 6 |
| **Wukirsari** | 18 | 22,09 | 694,8 | 6,35 | 2,43 | 0,710 | 6 / 3 / 9 |
| **Glagaharjo** | 17 | 19,07 | 649,5 | 6,26 | 2,46 | 0,621 | 6 / 6 / 5 |
| **Kepuharjo** | 15 | 15,21 | 699,5 | 6,16 | 2,56 | 0,743 | 5 / 6 / 4 |

> Catatan penting: **Kepuharjo** memiliki rata-rata elevasi tertinggi (`699,5 m`) dan NDVI tertinggi (`0,743`), **Glagaharjo** memiliki NDVI terendah (`0,621`), sedangkan **Umbulharjo** dan **Wukirsari** masing-masing memiliki `9` lahan tadah hujan (jumlah terbanyak dalam dataset).

---

## 2. Segmentasi Biofisik Lahan (K-Means Clustering)

### Perbaikan Metodologi dari 5 Fitur ke 4 Fitur
- **Model lama (5 fitur):** Mengikutsertakan `area_ha` bersama 4 fitur biofisik menghasilkan *silhouette score* hanya **`0,1689`**, karena luas kepemilikan lahan tidak mencerminkan sifat ekologi tanah.
- **Model v2.0 (4 fitur murni):** Menggunakan `StandardScaler` + `KMeans(n_clusters=3, random_state=42, n_init=20)` pada **`elevation_m`, `soil_ph`, `organic_carbon`, `ndvi`**. Hasil *silhouette score* meningkat menjadi **`0,2233`**.

### Interpretasi Ilmiah yang Jujur
Nilai *silhouette score* `0,2233` secara statistik menunjukkan bahwa kondisi lahan di Cangkringan bersifat **kontinu/bergradasi halus**, bukan terpisah menjadi klaster tajam. Oleh karena itu, segmen **A, B, C wajib diposisikan sebagai panduan eksploratif awal**, bukan batas klasifikasi mutlak.

### Profil Centroid Segmen

| Segmen | Nama | Jumlah Sampel | Elevasi (m) | pH Tanah | C-Organik (%) | NDVI | Karakteristik Utama |
|---|---|---:|---:|---:|---:|---:|---|
| **A** | Zona Menengah-Netral | 42 | 654,17 | 6,56 | 2,36 | 0,694 | Elevasi menengah, pH paling mendekati netral, cocok rotasi padi-palawija/hortikultura bila air mencukupi. |
| **B** | Zona Lereng Atas Subur & Vegetasi Rapat | 36 | 763,89 | 5,94 | 2,66 | 0,774 | Lereng atas, C-organik & NDVI tertinggi, pH agak asam; adaptif untuk Salak Pondoh atau hortikultura dataran menengah-atas. |
| **C** | Zona Lereng Bawah Vegetasi Jarang | 22 | 553,27 | 5,97 | 2,43 | 0,577 | Elevasi lebih rendah, NDVI terendah, pH agak asam; prioritas pembenahan bahan organik dan cek ketersediaan irigasi. |

### Out-of-Distribution (OOD) Guard
Di [packages/agronomy/land_analyzer.py](../packages/agronomy/land_analyzer.py), setiap input pengguna yang valid secara fisik (mis. elevasi 0–3000 m) tetapi berada di luar rentang observasi 100 lahan sampel (`elevasi 451–899 m`, `pH 5,54–6,80`, `C-organik 1,51–3,48%`, `NDVI 0,459–0,887`, `luas 0,21–2,0 ha`) **tidak ditolak**, melainkan diberi peringatan eksplisit dalam `ood_warnings` agar diverifikasi oleh Penyuluh Pertanian Lapangan (PPL).

---

## 3. Mesin Aturan Kesesuaian 6 Komoditas (`suitability.py`)

Untuk menghindari klaim prediksi panen yang tidak valid, rekomendasi komoditas dibangun secara **hibrida deterministik** berdasarkan panduan Kementan/BSIP (`CropRule` di [packages/agronomy/suitability.py](../packages/agronomy/suitability.py)), bukan regresi black-box:

1. **Padi (`IR64`):** Elevasi optimal `0–650 m` (toleransi `0–1000 m`), pH optimal `5,5–6,5`, kebutuhan air `high` (butuh irigasi teknis/semi teknis).
2. **Jagung (`Bisi 18`):** Elevasi optimal `0–900 m` (toleransi `0–1200 m`), pH optimal `5,8–7,0`, kebutuhan air `low` (adaptif lahan tadah hujan).
3. **Salak Pondoh (`Pondoh Sleman`):** Elevasi optimal `400–800 m`, pH optimal `5,5–6,5`, menyukai C-organik tinggi, kebutuhan air `medium`.
4. **Cabai Merah (`Keriting Lokal`):** Elevasi optimal `0–900 m`, pH optimal `6,0–7,0`, menyukai C-organik tinggi, kebutuhan air `medium`.
5. **Tomat (`Servo`):** Elevasi optimal `450–1000 m`, pH optimal `6,0–6,5`, menyukai C-organik tinggi, kebutuhan air `medium`.
6. **Bawang Merah (`Tajuk`):** Elevasi optimal `0–550 m` (toleransi `0–750 m`), pH optimal `5,6–6,5` (toleransi `5,2–7,0`), kebutuhan air `low`.

Hasil skor (`0–100`) dikelompokkan ke tiga tingkat: **Sangat Cocok** (`>= 82`), **Cukup Cocok** (`65–81`), dan **Perlu Penyesuaian** (`< 65`). Apabila elevasi atau pH berada di luar rentang toleransi, skor otomatis dibatasi (`<= 49` untuk satu faktor di luar toleransi, `<= 35` untuk keduanya) dan dipaksa menjadi **Perlu Penyesuaian**.

---

## 4. Temuan Audit Data & Alasan Penolakan Fitur Berisiko

Bagian ini sangat penting untuk **Bab Metodologi / Evaluasi** pada laporan, sekaligus memastikan AI tidak membuat klaim keliru:

### A. Penolakan Prediksi Hasil Panen (`ML_Dataset` & `Planting_Harvest`)
- **Temuan pada `Planting_Harvest` (`480` baris, tepat `96` baris/tahun untuk `2022–2026`):**
  - `477` dari `480` baris memiliki ketidaksesuaian antara luas tanam dan luas lahan pada data (`476` di antaranya selisih `> 0,01 ha`).
  - Rata-rata hasil panen tercatat `14,065 ton/ha` dengan nilai maksimum mencapai `64,64 ton/ha`.
  - Uji `IsolationForest` menandai `48` baris anomali dengan rata-rata yield `27,86 ton/ha` (vs `12,53 ton/ha` pada baris normal).
- **Evaluasi Model Regresi pada `ML_Dataset` (`300` baris, periode `2022-04-15` s.d. `2025-05-15`, rata-rata yield `14,692 ton/ha`):**
  - `LinearRegression`: $R^2$ uji = **`0,0071`**, RMSE uji = `9,5012`, rata-rata 5-fold CV $R^2$ = `0,0175`.
  - `RandomForestRegressor`: $R^2$ uji = **`-0,0756`**, RMSE uji = `9,8890`, rata-rata 5-fold CV $R^2$ = `-0,1148`.
- **Keputusan Sistem:** Prediksi hasil panen (ton/ha) **ditolak dan dinonaktifkan sepenuhnya** karena $R^2 \approx 0$ hingga negatif menunjukkan model tidak memiliki daya prediksi di atas tebakan rata-rata.

### B. Penolakan `Price_Data` Simulasi & Penggunaan Acuan Resmi BPS/Bapanas
- **Temuan pada `Price_Data` (`360` baris):** Rentang harga keseluruhan sangat lebar dan tidak mencerminkan harga tingkat petani di Sleman (`Rp 5.123–89.975/kg`), dengan rata-rata per komoditas:
  - `Salak Pondoh`: `Rp 41.827,1/kg` (`5.123–88.789`)
  - `Cabai Merah`: `Rp 44.777,6/kg` (`5.365–88.581`)
  - `Jagung`: `Rp 46.960,4/kg` (`5.428–88.755`)
  - `Padi`: `Rp 49.195,0/kg` (`5.705–89.975`)
  - `Bawang Merah`: `Rp 49.602,6/kg` (`5.795–88.623`)
  - `Tomat`: `Rp 52.082,0/kg` (`7.726–87.830`)
- **Keputusan Sistem:** `Price_Data` dilarang dipakai menghitung proyeksi keuntungan. Sebagai gantinya, kalkulator BEP hanya memakai **asumsi hasil panen yang dimasukkan pengguna sendiri** lalu membandingkannya dengan **Acuan Resmi BPS & Badan Pangan Nasional 2025**:
  - Rata-rata harga gabah (BPS 2025): **`Rp 7.081 / kg`**
  - HPP GKP (Bapanas): **`Rp 6.500 / kg`**
  - HPP Jagung (Bapanas): **`Rp 5.500 / kg`**
  - Produktivitas padi riil (BPS): **`4,635 ton / ha`**

### C. Biaya Usaha Tani per Hektar (`Cost_Data`, Dipakai Penuh)

| Komoditas | Varietas | Benih (Rp) | Pupuk (Rp) | Pestisida (Rp) | Tenaga Kerja (Rp) | Total / ha (Rp) |
|---|---|---:|---:|---:|---:|---:|
| **Padi** | IR64 | 1.163.952 | 5.063.794 | 666.202 | 7.424.486 | **14.318.434** |
| **Jagung** | Bisi 18 | 811.213 | 4.229.002 | 868.146 | 5.100.856 | **11.009.217** |
| **Bawang Merah** | Tajuk | 635.767 | 2.502.652 | 1.246.833 | 5.925.394 | **10.310.646** |
| **Cabai Merah** | Keriting Lokal | 1.270.508 | 2.936.853 | 753.650 | 5.316.299 | **10.277.310** |
| **Tomat** | Servo | 537.026 | 2.892.135 | 891.714 | 5.531.939 | **9.852.814** |
| **Salak Pondoh** | Pondoh Sleman | 927.861 | 3.584.106 | 1.376.460 | 3.510.027 | **9.398.454** |

### D. Klimatologi & Catatan Hama (`Weather_Data` & `Pest_Data`)
- **Cuaca (`60` bulan):** Curah hujan rata-rata `255,0 mm/bulan` (min `95,6 mm`, maks `430,7 mm`), suhu `23,0–27,9 °C`, kelembapan `70–94%`.
- **Hama (`30` baris total):** `Wereng` (`12`), `Thrips` (`5`), `Ulat Grayak` (`5`), `Jamur Daun` (`3`), dan `Tidak Ada` (`5`, dengan label keparahan `Medium: 3, High: 1, Low: 1`). Jumlah sampel terlalu kecil dan mengandung inkonsistensi label sehingga tidak dijadikan model prediksi hama otomatis.

---

## 5. Panduan Penulisan Laporan (Boleh vs Dilarang Diklaim)

| Aspek | Boleh Diklaim di Laporan | Dilarang Diklaim di Laporan |
|---|---|---|
| **Clustering** | Segmentasi eksploratif 4 fitur biofisik meningkatkan *silhouette score* dari `0,1689` menjadi `0,2233` dan menghasilkan 3 zona indikatif (A, B, C). | "Model K-Means berhasil mengklasifikasikan lahan petani secara akurat/mutlak." |
| **Prediksi Panen** | Evaluasi `LinearRegression` ($R^2 = 0{,}0071$) dan `RandomForest` ($R^2 = -0{,}0756$) membuktikan fitur pada `ML_Dataset` tidak layak untuk memprediksi tonase, sehingga fitur tersebut dinonaktifkan demi integritas ilmiah. | "Sistem mampu memprediksi hasil panen padi dalam ton/ha menggunakan Machine Learning." |
| **Ekonomi / RAB** | Perhitungan biaya tanam proporsional per hektar memakai `Cost_Data` dan analisis titik impas (BEP) terhadap HPP/harga acuan resmi BPS & Bapanas 2025. | "Sistem menghitung estimasi keuntungan/laba bersih berdasarkan `Price_Data`." |
| **Asisten AI** | Hybrid RAG (BM25 + TF-IDF RRF) + *tool-calling* deterministik mencegah halusinasi angka dan tetap berfungsi offline/fallback tanpa API key LLM eksternal. | "AI menjawab seluruh pertanyaan agronomi secara bebas dari pengetahuan internal LLM tanpa batasan." |

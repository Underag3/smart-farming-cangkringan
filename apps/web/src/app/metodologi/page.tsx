"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { BlurReveal } from "@/components/BlurReveal";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { api } from "@/lib/api";
import type { AuditResponse } from "@/lib/types";
import { formatRupiah } from "@/lib/whatsapp";

export default function MetodologiPage() {
  const [audit, setAudit] = useState<AuditResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api
      .getAudit(controller.signal)
      .then(setAudit)
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Gagal memuat ringkasan audit data dari backend."
        );
      });
    return () => controller.abort();
  }, []);

  if (error) {
    return (
      <div className="bg-white px-6 py-16 md:px-12">
        <div className="mx-auto max-w-[1400px] rounded-[4px] border border-red-400 bg-red-50 p-5 text-sm text-red-900">
          {error}
        </div>
      </div>
    );
  }

  if (!audit) {
    return (
      <div className="bg-white px-5 py-16 text-sm text-[#5C584F]">
        Memuat ringkasan audit data &amp; hasil evaluasi model...
      </div>
    );
  }

  const { clustering, audit_findings, pest_summary } = audit;

  return (
    <div className="bg-white px-6 py-12 md:px-12 md:py-16">
      <div className="mx-auto max-w-[1400px] space-y-12">
        <BlurReveal immediate>
          <p className="eyebrow-tag">
            <ShieldCheck className="h-3.5 w-3.5 text-[#20462B]" />
            <span>Metodologi &amp; Audit Data</span>
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold uppercase leading-tight tracking-[-0.02em] text-[#303030] md:text-5xl">
            Sumber Data &amp; Batasan Sistem
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#5C584F]">
            Ringkasan sumber data, hasil evaluasi model statistik, alasan tidak
            ditampilkannya prediksi panen, serta harga acuan resmi yang
            digunakan.
          </p>
        </BlurReveal>

        {/* 3-Column Architectural Grid */}
        <section className="grid grid-cols-1 border-t border-b border-[rgba(48,48,48,0.2)] md:grid-cols-3">
          <div className="border-b border-[rgba(48,48,48,0.2)] py-7 md:border-b-0 md:border-r md:pr-6">
            <p className="eyebrow-tag">1. SEGMENTASI LAHAN</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.02em] text-[#20462B]">
              Analisis Eksploratif ({clustering.silhouette_4feat})
            </h2>
            <p className="mt-3 text-sm text-[#5C584F]">
              Pengelompokan hanya menggunakan 4 fitur kondisi tanah dan tanaman
              (tanpa luas lahan), dengan skor Silhouette yang lebih baik
              dibanding model 5 fitur ({clustering.silhouette_5feat_legacy}).
            </p>
          </div>

          <div className="border-b border-[rgba(48,48,48,0.2)] py-7 md:border-b-0 md:border-r md:px-6">
            <p className="eyebrow-tag">2. PREDIKSI PANEN DINONAKTIFKAN</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.02em] text-[#303030]">
              Daya Prediksi Tidak Memadai
            </h2>
            <p className="mt-3 text-sm text-[#5C584F]">
              Pada pengujian terhadap {audit_findings.yield_prediction_rejection.ml_rows}{" "}
              baris data panen, model regresi menghasilkan nilai R² mendekati
              nol dan negatif (Linear Regression{" "}
              {audit_findings.yield_prediction_rejection.linear_regression.r2_test}{" "}
              &amp; Random Forest{" "}
              {audit_findings.yield_prediction_rejection.random_forest.r2_test}
              ), sehingga fitur prediksi panen tidak ditampilkan.
            </p>
          </div>

          <div className="py-7 md:pl-6">
            <p className="eyebrow-tag">3. HARGA ACUAN RESMI BPS</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.02em] text-[#303030]">
              Referensi Tahun 2025
            </h2>
            <p className="mt-3 text-sm text-[#5C584F]">
              Harga simulasi pada dataset latihan (
              {formatRupiah(audit_findings.price_data_rejection.overall_min_rp_kg)}
              –{formatRupiah(audit_findings.price_data_rejection.overall_max_rp_kg)}
              /kg) tidak realistis. Sistem menggunakan acuan resmi HPP GKP{" "}
              {formatRupiah(audit_findings.official_bps_benchmarks.hpp_gkp_rp_kg)}
              /kg &amp; Gabah{" "}
              {formatRupiah(
                audit_findings.official_bps_benchmarks
                  .rata_rata_harga_gabah_2025_rp_kg
              )}
              /kg.
            </p>
          </div>
        </section>

        {/* Detailed Audit List */}
        <section className="rounded-[6px] border border-[rgba(48,48,48,0.2)] bg-white p-6 shadow-[0_4px_20px_rgba(17,38,23,0.08)] md:p-8">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#303030] md:text-3xl">
            Temuan Audit Dataset
          </h2>
          <div className="mt-4 divide-y divide-[rgba(48,48,48,0.16)] text-sm text-[#5C584F]">
            <div className="py-3.5">
              <strong className="text-[#303030]">
                Inkonsistensi Luas Tanam dan Luas Panen (
                {audit_findings.planting_harvest.total_rows} baris):
              </strong>{" "}
              Luas tanam dan luas panen berbeda pada{" "}
              <strong>
                {audit_findings.planting_harvest.area_mismatch_exact_count} baris
              </strong>{" "}
              ({audit_findings.planting_harvest.area_mismatch_gt_001_count}{" "}
              baris memiliki selisih lebih dari 0,01 ha).
            </div>
            <div className="py-3.5">
              <strong className="text-[#303030]">
                Anomali Produktivitas Panen:
              </strong>{" "}
              Terdeteksi{" "}
              <strong>
                {audit_findings.planting_harvest.isolation_forest_anomalies}{" "}
                baris anomali
              </strong>{" "}
              dengan rata-rata{" "}
              {audit_findings.planting_harvest.isolation_forest_anom_yield_mean}{" "}
              ton/ha dibanding rata-rata data normal{" "}
              {audit_findings.planting_harvest.isolation_forest_norm_yield_mean}{" "}
              ton/ha.
            </div>
            <div className="py-3.5">
              <strong className="text-[#303030]">
                Inkonsistensi Catatan Hama ({pest_summary.total_records} baris):
              </strong>{" "}
              Terdapat {pest_summary.tidak_ada_total} baris berlabel{" "}
              <code>Tidak Ada</code> hama namun tetap mencantumkan tingkat
              keparahan (
              {Object.entries(pest_summary.tidak_ada_by_severity)
                .map(([k, v]) => `${v} ${k}`)
                .join(", ")}
              ).
            </div>
          </div>
        </section>

        <DisclaimerBanner message={clustering.disclaimer} />
      </div>
    </div>
  );
}

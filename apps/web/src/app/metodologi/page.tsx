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

  useEffect(() => {
    api.getAudit().then(setAudit).catch(() => {});
  }, []);

  if (!audit) {
    return (
      <div className="bg-[#DFD7C9] px-5 py-16 text-sm text-[#5C584F]">
        Memuat ringkasan audit data &amp; hasil evaluasi model...
      </div>
    );
  }

  const { clustering, audit_findings, pest_summary } = audit;

  return (
    <div className="bg-[#DFD7C9] px-5 py-12 md:px-10 md:py-16">
      <div className="mx-auto max-w-6xl space-y-12">
        <BlurReveal immediate>
          <p className="eyebrow-tag">
            <ShieldCheck className="h-3.5 w-3.5 text-[#20462B]" />
            <span>Keterbukaan Data</span>
          </p>
          <h1 className="mt-3 font-serif text-4xl font-light uppercase leading-tight text-[#303030] md:text-6xl">
            Sumber Data &amp; Batasan Sistem
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#5C584F]">
            Penjelasan sederhana tentang asal angka-angka di website ini, kenapa
            kami tidak menebak jumlah hasil panen, serta harga resmi yang
            dipakai sebagai pembanding.
          </p>
        </BlurReveal>

        {/* 3-Column Architectural Grid */}
        <section className="grid grid-cols-1 border-t border-b border-[rgba(48,48,48,0.2)] md:grid-cols-3">
          <div className="border-b border-[rgba(48,48,48,0.2)] py-7 md:border-b-0 md:border-r md:pr-6">
            <p className="eyebrow-tag">1. PENGELOMPOKAN LAHAN</p>
            <h2 className="mt-2 font-serif text-3xl font-light text-[#20462B]">
              Gambaran Awal ({clustering.silhouette_4feat})
            </h2>
            <p className="mt-3 text-sm text-[#5C584F]">
              Pengelompokan kini hanya melihat kondisi tanah dan tanaman (tanpa
              luas petak), sehingga hasilnya lebih masuk akal dibanding versi
              awal ({clustering.silhouette_5feat_legacy}).
            </p>
          </div>

          <div className="border-b border-[rgba(48,48,48,0.2)] py-7 md:border-b-0 md:border-r md:px-6">
            <p className="eyebrow-tag">2. TIDAK MENEBAK PANEN</p>
            <h2 className="mt-2 font-serif text-3xl font-light text-[#303030]">
              Data Belum Cukup Akurat
            </h2>
            <p className="mt-3 text-sm text-[#5C584F]">
              Saat diuji pada {audit_findings.yield_prediction_rejection.ml_rows}{" "}
              catatan panen, model tebakan meleset (skor uji R²{" "}
              {audit_findings.yield_prediction_rejection.linear_regression.r2_test}{" "}
              &amp;{" "}
              {audit_findings.yield_prediction_rejection.random_forest.r2_test}
              ). Karena itu kami tidak menampilkan tebakan hasil panen.
            </p>
          </div>

          <div className="py-7 md:pl-6">
            <p className="eyebrow-tag">3. HARGA RESMI BPS</p>
            <h2 className="mt-2 font-serif text-3xl font-light text-[#303030]">
              Pakai Acuan 2025
            </h2>
            <p className="mt-3 text-sm text-[#5C584F]">
              Harga simulasi di data latihan (
              {formatRupiah(audit_findings.price_data_rejection.overall_min_rp_kg)}
              –{formatRupiah(audit_findings.price_data_rejection.overall_max_rp_kg)}
              /kg) terlalu tinggi dan tidak wajar. Kami memakai acuan resmi HPP
              GKP{" "}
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
        <section className="rounded-[6px] border border-[rgba(48,48,48,0.2)] bg-[#F2EADA] p-6 md:p-8">
          <h2 className="font-serif text-2xl font-light text-[#303030] md:text-3xl">
            Catatan Pemeriksaan Data
          </h2>
          <div className="mt-4 divide-y divide-[rgba(48,48,48,0.16)] text-sm text-[#5C584F]">
            <div className="py-3.5">
              <strong className="text-[#303030]">
                Selisih Luas Tanam dan Luas Panen (
                {audit_findings.planting_harvest.total_rows} catatan):
              </strong>{" "}
              Luas tanam dan luas panen tidak sama pada{" "}
              <strong>
                {audit_findings.planting_harvest.area_mismatch_exact_count} baris
              </strong>{" "}
              ({audit_findings.planting_harvest.area_mismatch_gt_001_count}{" "}
              baris berselisih lebih dari 0,01 ha).
            </div>
            <div className="py-3.5">
              <strong className="text-[#303030]">
                Catatan Panen yang Terlalu Tinggi:
              </strong>{" "}
              Ditemukan{" "}
              <strong>
                {audit_findings.planting_harvest.isolation_forest_anomalies}{" "}
                catatan panen tidak wajar
              </strong>{" "}
              dengan rata-rata{" "}
              {audit_findings.planting_harvest.isolation_forest_anom_yield_mean}{" "}
              ton/ha dibanding catatan normal{" "}
              {audit_findings.planting_harvest.isolation_forest_norm_yield_mean}{" "}
              ton/ha.
            </div>
            <div className="py-3.5">
              <strong className="text-[#303030]">
                Catatan Hama ({pest_summary.total_records} baris):
              </strong>{" "}
              Ada {pest_summary.tidak_ada_total} baris bertuliskan{" "}
              <code>Tidak Ada</code> hama tetapi tetap mencantumkan tingkat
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

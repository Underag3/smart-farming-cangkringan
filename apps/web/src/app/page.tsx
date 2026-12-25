"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { ArrowRight, Calculator, MapPin, MessageSquare, Sprout } from "lucide-react";
import { BlurReveal } from "@/components/BlurReveal";
import { ChatAtelier } from "@/components/ChatAtelier";
import { HeroSection } from "@/components/HeroSection";
import { formatRupiah } from "@/lib/whatsapp";

const SERVICE_CARDS = [
  {
    icon: MessageSquare,
    title: "Konsultasi AI",
    desc: "Tanya biaya tanam, hama, cuaca, atau kondisi tanah langsung dari data lokal.",
    href: "#tanya-tani",
    cta: "Mulai Tanya",
  },
  {
    icon: Sprout,
    title: "Analisis Lahan",
    desc: "Masukkan ketinggian, pH, dan irigasi untuk melihat tanaman yang paling sesuai.",
    href: "/analisis-lahan",
    cta: "Cek Kondisi Lahan",
  },
  {
    icon: Calculator,
    title: "Kalkulator Biaya",
    desc: "Hitung rincian modal benih, pupuk, pestisida, dan tenaga kerja sesuai luas lahan.",
    href: "/kalkulator-biaya",
    cta: "Hitung Modal",
  },
  {
    icon: MapPin,
    title: "Peta Kalurahan",
    desc: "Jelajahi sebaran 100 lahan sampel, irigasi, curah hujan, dan catatan hama.",
    href: "/peta-kalurahan",
    cta: "Buka Peta",
  },
];

const SPACE_TABS = [
  {
    id: "seg-a",
    label: "Kelompok A · Tanah Netral",
    subtitle: "42 Lahan · Ketinggian Sedang & Tanah Netral",
    image: "/images/segmen-a-padi.webp",
    imageAlt: "Persawahan padi bertingkat dengan saluran irigasi batu di lereng Merapi",
    description:
      "Ketinggian rata-rata 654 m dengan pH tanah paling mendekati netral (6,56) dan vegetasi cukup rapat (NDVI 0,694). Cocok untuk padi, jagung, atau sayuran bila irigasi lancar.",
    metrics: [
      { k: "Ketinggian Rata-rata", v: "654,2 m" },
      { k: "pH Tanah", v: "6,56" },
      { k: "Bahan Organik", v: "2,36%" },
      { k: "Kehijauan (NDVI)", v: "0,694" },
    ],
    ctaHref: "/analisis-lahan",
    ctaLabel: "Analisis Lahan",
  },
  {
    id: "seg-b",
    label: "Kelompok B · Lereng Atas",
    subtitle: "36 Lahan · Subur & Tanaman Rapat",
    image: "/images/segmen-b-salak.webp",
    imageAlt: "Kebun Salak Pondoh rapat di tanah vulkanik lereng Merapi",
    description:
      "Berada pada ketinggian lebih tinggi (rata-rata 764 m) dengan bahan organik tertinggi (2,66%) dan pH agak masam (5,94). Sesuai untuk Salak Pondoh dan kebun lereng.",
    metrics: [
      { k: "Ketinggian Rata-rata", v: "763,9 m" },
      { k: "pH Tanah", v: "5,94" },
      { k: "Bahan Organik", v: "2,66%" },
      { k: "Kehijauan (NDVI)", v: "0,774" },
    ],
    ctaHref: "/analisis-lahan",
    ctaLabel: "Analisis Lereng Atas",
  },
  {
    id: "seg-c",
    label: "Kelompok C · Lahan Terbuka",
    subtitle: "22 Lahan · Lereng Bawah & Lebih Terbuka",
    image: "/images/segmen-c-palawija.webp",
    imageAlt: "Lahan kering terasering dengan mulsa jerami dan tanaman jagung cabai",
    description:
      "Berada di lereng lebih rendah (rata-rata 553 m) dengan tutupan vegetasi lebih jarang (NDVI 0,577) dan pH 5,97. Disarankan penambahan kompos untuk menjaga kelembapan tanah.",
    metrics: [
      { k: "Ketinggian Rata-rata", v: "553,3 m" },
      { k: "pH Tanah", v: "5,97" },
      { k: "Bahan Organik", v: "2,43%" },
      { k: "Kehijauan (NDVI)", v: "0,577" },
    ],
    ctaHref: "/analisis-lahan",
    ctaLabel: "Analisis Lahan",
  },
  {
    id: "kalurahan",
    label: "5 Kalurahan Cangkringan",
    subtitle: "100 Lahan · Total 108,7 Hektar",
    image: "/images/hero-merapi.webp",
    imageAlt: "Lanskap lima kalurahan Cangkringan berlatar Gunung Merapi",
    description:
      "Meliputi Umbulharjo (26), Argomulyo (24), Wukirsari (18), Glagaharjo (17), dan Kepuharjo (15) di atas tanah vulkanik Merapi.",
    metrics: [
      { k: "Ketinggian Lahan", v: "451–899 m" },
      { k: "Irigasi Teknis", v: "35 Lahan" },
      { k: "Semi Teknis", v: "32 Lahan" },
      { k: "Tadah Hujan", v: "33 Lahan" },
    ],
    ctaHref: "/peta-kalurahan",
    ctaLabel: "Lihat Peta Kalurahan",
  },
];

const FEATURED_CROPS = [
  {
    name: "Padi Sawah",
    queryName: "Padi",
    variety: "IR64",
    costPerHa: 14318434,
    image: "/images/segmen-a-padi.webp",
    imageAlt: "Hamparan sawah padi beririgasi di lereng Merapi",
    summary:
      "Tenaga kerja mencakup lebih dari separuh biaya per hektar. Ideal untuk lahan beririgasi lancar dengan pantauan hama Wereng.",
  },
  {
    name: "Salak Pondoh",
    queryName: "Salak Pondoh",
    variety: "Pondoh Sleman",
    costPerHa: 9398454,
    image: "/images/segmen-b-salak.webp",
    imageAlt: "Rumpun Salak Pondoh Sleman dengan tandan buah di tanah vulkanik",
    summary:
      "Komoditas unggulan lereng Merapi dengan biaya tanam per hektar terendah pada dataset. Cocok di tanah agak masam (pH 5,5–6,5).",
  },
  {
    name: "Jagung & Sayuran",
    queryName: "Jagung",
    variety: "Bisi 18 / Lokal / Servo / Tajuk",
    costPerHa: 11009217,
    image: "/images/crop-hortikultura.webp",
    imageAlt: "Hasil panen bawang merah, cabai merah, dan kompos organik di keranjang bambu",
    summary:
      "Pilihan rotasi tanam: Jagung (Rp 11,01 jt/ha), Bawang Merah (Rp 10,31 jt/ha), Cabai Merah (Rp 10,28 jt/ha), dan Tomat (Rp 9,85 jt/ha).",
  },
];

export default function HomePage() {
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  const currentTab = SPACE_TABS[activeTabIdx];

  return (
    <div className="relative">
      {/* 1. Sticky Living Hero */}
      <HeroSection />

      {/* Sliding Curtain Wrapper */}
      <div
        id="curtain-content"
        className="relative z-10 bg-white shadow-[0_-8px_20px_rgba(17,38,23,0.14)]"
      >
        {/* 2. Quick Service Orientation (4 clear actions) */}
        <section className="bg-white px-6 pt-20 pb-16 md:px-12 md:pt-24 md:pb-20">
          <div className="mx-auto max-w-[1400px]">
            <BlurReveal className="max-w-2xl">
              <p className="eyebrow-tag">
                <span className="h-1.5 w-1.5 rounded-full bg-[#20462B]" />
                <span>Layanan Utama</span>
              </p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.02em] text-[#303030] md:text-5xl">
                Pilih Kebutuhan Anda
              </h2>
              <p className="mt-3 text-base text-[#5C584F]">
                Empat alat bantu utama untuk merencanakan budidaya dan biaya usaha
                tani di Kecamatan Cangkringan.
              </p>
            </BlurReveal>

            <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {SERVICE_CARDS.map((card) => {
                const Icon = card.icon;
                const isAnchor = card.href.startsWith("#");
                const cardBody = (
                  <>
                    <div>
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#20462B]/10 text-[#20462B]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="mt-5 font-display text-xl font-semibold tracking-[-0.015em] text-[#303030]">
                        {card.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#5C584F]">
                        {card.desc}
                      </p>
                    </div>
                    <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#20462B] group-hover:underline">
                      <span>{card.cta}</span>
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </>
                );

                const cardClass =
                  "group flex flex-col justify-between rounded-xl border border-black/10 bg-white p-6 shadow-[0_4px_20px_rgba(17,38,23,0.06)] transition-all hover:border-[#20462B]/40 hover:shadow-[0_8px_28px_rgba(17,38,23,0.1)]";

                return isAnchor ? (
                  <a key={card.title} href={card.href} className={cardClass}>
                    {cardBody}
                  </a>
                ) : (
                  <Link key={card.title} href={card.href} className={cardClass}>
                    {cardBody}
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. Interactive Consultation Atelier (#tanya-tani) */}
        <section
          id="tanya-tani"
          className="border-t border-black/10 bg-white px-6 py-16 md:px-12 md:py-20"
        >
          <div className="mx-auto max-w-[1400px]">
            <BlurReveal>
              <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div>
                  <p className="eyebrow-tag">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#20462B]" />
                    <span>Asisten Konsultasi</span>
                  </p>
                  <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.02em] text-[#303030] md:text-5xl">
                    Konsultasi Pertanian
                  </h2>
                </div>
                <p className="max-w-md text-sm text-[#5C584F]">
                  Perhitungan biaya, profil lahan, dan harga acuan bersumber
                  langsung dari dataset Cangkringan serta referensi resmi BPS.
                </p>
              </div>
            </BlurReveal>

            <Suspense
              fallback={
                <div className="rounded-[6px] border border-[rgba(48,48,48,0.2)] bg-white p-6 text-sm text-[#5C584F] shadow-[0_4px_20px_rgba(17,38,23,0.08)]">
                  Memuat ruang konsultasi...
                </div>
              }
            >
              <ChatAtelier />
            </Suspense>
          </div>
        </section>

        {/* 4. Interactive Land Segments Explorer */}
        <section className="border-t border-black/10 bg-white px-6 py-16 md:px-12 md:py-20">
          <div className="mx-auto max-w-[1400px]">
            <BlurReveal className="mb-10 max-w-2xl">
              <p className="eyebrow-tag">
                <span className="h-1.5 w-1.5 rounded-full bg-[#20462B]" />
                <span>Profil Lahan Wilayah</span>
              </p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.02em] text-[#303030] md:text-5xl">
                Mengenal Kelompok Lahan Cangkringan
              </h2>
            </BlurReveal>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* Left Dark Forest Green Tab Selector */}
              <div className="flex min-h-[460px] flex-col justify-between rounded-xl bg-[#20462B] p-6 text-[#FFFFFF] shadow-[0_4px_20px_rgba(17,38,23,0.12)] md:min-h-[540px] md:p-10">
                <div>
                  <p className="text-xs uppercase tracking-[0.14em] text-[#ADB19F]">
                    Pilih Kelompok
                  </p>
                  <div className="mt-6 flex flex-col gap-3" role="tablist">
                    {SPACE_TABS.map((tab, idx) => {
                      const active = idx === activeTabIdx;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setActiveTabIdx(idx)}
                          className={`flex min-h-[44px] items-center gap-3 text-left font-display text-xl font-semibold tracking-[-0.015em] transition-all duration-200 md:text-2xl ${
                            active
                              ? "translate-x-1.5 text-[#FFFFFF]"
                              : "text-[#ADB19F]/70 hover:text-[#FFFFFF]"
                          }`}
                        >
                          {active && (
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFFFFF] text-[#20462B]">
                              <ArrowRight className="h-3 w-3" />
                            </span>
                          )}
                          <span>{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <p className="mt-8 max-w-md text-sm leading-relaxed text-[#FFFFFF]/90">
                  {currentTab.description}
                </p>
              </div>

              {/* Right Photographic + Metrics Card */}
              <div
                key={currentTab.id}
                className="media-blur-enter flex min-h-[460px] flex-col justify-between overflow-hidden rounded-xl border border-black/10 bg-white shadow-[0_4px_20px_rgba(17,38,23,0.08)] md:min-h-[540px]"
              >
                <div className="relative h-56 w-full overflow-hidden bg-[#112617] md:h-64">
                  <img
                    src={currentTab.image}
                    alt={currentTab.imageAlt}
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between p-6 md:p-8">
                  <div>
                    <h3 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#303030]">
                      {currentTab.subtitle}
                    </h3>

                    <div className="mt-5 grid grid-cols-2 border-t border-black/10">
                      {currentTab.metrics.map((m, i) => (
                        <div
                          key={m.k}
                          className={`border-b border-black/10 py-3 ${
                            i % 2 === 0
                              ? "border-r border-black/10 pr-3"
                              : "pl-4"
                          }`}
                        >
                          <p className="text-[11px] uppercase tracking-[0.08em] text-[#5C584F]">
                            {m.k}
                          </p>
                          <p className="mt-0.5 font-display text-xl font-semibold tracking-[-0.02em] tabular-nums text-[#20462B]">
                            {m.v}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                    <p className="max-w-xs text-xs text-[#5C584F]">
                      Gambaran awal sebelum verifikasi penyuluh pertanian (PPL).
                    </p>
                    <Link href={currentTab.ctaHref} className="btn-drs-primary">
                      {currentTab.ctaLabel}
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Featured Commodities (3-Column Clean Card Grid) */}
        <section className="border-t border-black/10 bg-white px-6 py-16 md:px-12 md:py-20">
          <div className="mx-auto max-w-[1400px]">
            <BlurReveal className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <p className="eyebrow-tag">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#20462B]" />
                  <span>Referensi Biaya Tanam</span>
                </p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.02em] text-[#303030] md:text-5xl">
                  Tanaman Unggulan Cangkringan
                </h2>
              </div>
              <Link href="/kalkulator-biaya" className="btn-drs-dashed shrink-0">
                Lihat Semua 6 Komoditas
              </Link>
            </BlurReveal>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              {FEATURED_CROPS.map((crop) => (
                <div
                  key={crop.name}
                  className="flex flex-col justify-between overflow-hidden rounded-xl border border-black/10 bg-white shadow-[0_4px_20px_rgba(17,38,23,0.06)]"
                >
                  <div>
                    <div className="bg-[#112617]">
                      <img
                        src={crop.image}
                        alt={crop.imageAlt}
                        loading="lazy"
                        decoding="async"
                        className="aspect-[16/10] w-full object-cover"
                      />
                    </div>
                    <div className="p-6">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#303030]">
                          {crop.name}
                        </h3>
                        <span className="text-xs text-[#5C584F]">
                          {crop.variety}
                        </span>
                      </div>
                      <p className="mt-2 font-display text-xl font-semibold tracking-[-0.02em] tabular-nums text-[#20462B]">
                        {formatRupiah(crop.costPerHa)} / ha
                      </p>
                      <p className="mt-3 text-sm leading-relaxed text-[#5C584F]">
                        {crop.summary}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2.5 border-t border-black/10 px-6 py-4">
                    <Link
                      href={`/kalkulator-biaya?komoditas=${encodeURIComponent(
                        crop.queryName
                      )}&luas=1`}
                      className="btn-drs-primary flex-1 text-center"
                    >
                      Hitung Biaya
                    </Link>
                    <Link href="/analisis-lahan" className="btn-drs-dashed">
                      Cek Lahan
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Compact Transparency & Methodology Band */}
        <section className="relative overflow-hidden bg-[#112617] px-6 py-16 text-[#FFFFFF] md:px-12 md:py-20">
          <img
            src="/images/merapi-amber-band.webp"
            alt="Lanskap lereng Gunung Merapi saat senja"
            loading="lazy"
            decoding="async"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#112617]/80 via-[#112617]/75 to-[#112617]/90"
          />

          <div className="relative z-10 mx-auto max-w-[1400px]">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div className="max-w-xl">
                <p className="eyebrow-tag-light">Keterbukaan Sistem</p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.02em] text-[#FFFFFF] md:text-5xl">
                  Sumber Data &amp; Batasan Analisis
                </h2>
              </div>
              <Link href="/metodologi" className="btn-drs-dashed-light shrink-0">
                Pelajari Audit &amp; Metodologi
              </Link>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 border-t border-[#FFFFFF]/15 pt-10 md:grid-cols-3">
              <div>
                <p className="text-xs uppercase tracking-[0.12em] text-[#ADB19F]">
                  100 Lahan Sampel
                </p>
                <h3 className="mt-2 font-display text-xl font-semibold text-[#FFFFFF]">
                  Gambaran Eksploratif Awal
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#FFFFFF]/80">
                  Pengelompokan melihat ketinggian, pH, bahan organik, dan NDVI
                  di 5 kalurahan Cangkringan sebagai panduan awal sebelum cek PPL.
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.12em] text-[#ADB19F]">
                  Tanpa Tebakan Panen
                </p>
                <h3 className="mt-2 font-display text-xl font-semibold text-[#FFFFFF]">
                  Prediksi Tonase Dinonaktifkan
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#FFFFFF]/80">
                  Evaluasi pada data latihan menunjukkan daya prediksi tidak
                  memadai (R² 0,0071 &amp; -0,0756), sehingga tidak ditampilkan.
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.12em] text-[#ADB19F]">
                  Acuan Resmi 2025
                </p>
                <h3 className="mt-2 font-display text-xl font-semibold text-[#FFFFFF]">
                  Referensi BPS &amp; Bapanas
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#FFFFFF]/80">
                  Memakai harga gabah 2025 Rp 7.081/kg, HPP GKP Rp 6.500/kg, HPP
                  jagung Rp 5.500/kg, dan produktivitas padi 4,635 ton/ha.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

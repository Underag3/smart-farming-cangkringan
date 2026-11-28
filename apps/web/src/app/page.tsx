"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { ArrowRight } from "lucide-react";
import { BlurReveal } from "@/components/BlurReveal";
import { ChatAtelier } from "@/components/ChatAtelier";
import { HeroSection } from "@/components/HeroSection";
import { formatRupiah } from "@/lib/whatsapp";

const SPACE_TABS = [
  {
    id: "seg-a",
    label: "KELOMPOK A · TANAH NETRAL",
    subtitle: "42 Lahan · Ketinggian Sedang & Tanah Netral",
    image: "/images/segmen-a-padi.jpg",
    imageAlt: "Persawahan padi bertingkat dengan saluran irigasi batu di lereng Merapi",
    description:
      "Ketinggian rata-rata 654 m dengan pH tanah paling mendekati netral (6,56), kesuburan organik 2,36%, dan tanaman cukup rapat (NDVI 0,694). Cocok untuk giliran tanam padi, jagung, atau sayuran bila air lancar.",
    metrics: [
      { k: "Ketinggian Rata-rata", v: "654,2 m" },
      { k: "pH Tanah", v: "6,56" },
      { k: "Bahan Organik", v: "2,36%" },
      { k: "Kehijauan (NDVI)", v: "0,694" },
    ],
    ctaHref: "/analisis-lahan",
    ctaLabel: "Cek Lahan Anda",
  },
  {
    id: "seg-b",
    label: "KELOMPOK B · LERENG ATAS",
    subtitle: "36 Lahan · Subur & Tanaman Rapat",
    image: "/images/segmen-b-salak.jpg",
    imageAlt: "Kebun Salak Pondoh rapat di tanah vulkanik lereng Merapi",
    description:
      "Berada lebih tinggi (rata-rata 764 m) dengan kandungan organik tertinggi (2,66%) dan tanaman paling rimbun (NDVI 0,774), namun tanahnya agak masam (pH 5,94). Sangat pas untuk Salak Pondoh dan kebun lereng.",
    metrics: [
      { k: "Ketinggian Rata-rata", v: "763,9 m" },
      { k: "pH Tanah", v: "5,94" },
      { k: "Bahan Organik", v: "2,66%" },
      { k: "Kehijauan (NDVI)", v: "0,774" },
    ],
    ctaHref: "/analisis-lahan",
    ctaLabel: "Cek Lahan Lereng Atas",
  },
  {
    id: "seg-c",
    label: "KELOMPOK C · LAHAN TERBUKA",
    subtitle: "22 Lahan · Lereng Bawah & Lebih Terbuka",
    image: "/images/segmen-c-palawija.jpg",
    imageAlt: "Lahan kering terasering dengan mulsa jerami dan tanaman jagung cabai",
    description:
      "Berada di lereng lebih rendah (rata-rata 553 m) dengan tutupan tanaman paling jarang (NDVI 0,577) dan pH 5,97. Sebaiknya ditambah kompos atau pupuk organik untuk menjaga kelembapan tanah.",
    metrics: [
      { k: "Ketinggian Rata-rata", v: "553,3 m" },
      { k: "pH Tanah", v: "5,97" },
      { k: "Bahan Organik", v: "2,43%" },
      { k: "Kehijauan (NDVI)", v: "0,577" },
    ],
    ctaHref: "/analisis-lahan",
    ctaLabel: "Cek Kebutuhan Tanah",
  },
  {
    id: "kalurahan",
    label: "5 KALURAHAN CANGKRINGAN",
    subtitle: "100 Lahan · Total 108,7 Hektar",
    image: "/images/hero-merapi.jpg",
    imageAlt: "Lanskap lima kalurahan Cangkringan berlatar Gunung Merapi",
    description:
      "Meliputi Umbulharjo (26), Argomulyo (24), Wukirsari (18), Glagaharjo (17), dan Kepuharjo (15). Semua lahannya berjenis tanah vulkanik Merapi.",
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
    variety: "IR64",
    costPerHa: 14318434,
    image: "/images/segmen-a-padi.jpg",
    imageAlt: "Hamparan sawah padi beririgasi di lereng Merapi",
    summary:
      "Biaya tenaga kerjanya paling besar (lebih dari separuh modal per hektar). Paling baik ditanam jika pengairan lancar, serta rutin mengecek pangkal batang dari hama Wereng.",
  },
  {
    name: "Salak Pondoh",
    variety: "Pondoh Sleman",
    costPerHa: 9398454,
    image: "/images/segmen-b-salak.jpg",
    imageAlt: "Rumpun Salak Pondoh Sleman dengan tandan buah di tanah vulkanik",
    summary:
      "Tanaman andalan lereng Merapi dengan biaya tanam per hektar paling hemat di catatan kami. Tumbuh subur di tanah agak masam (pH 5,5–6,5) dengan tambahan pupuk kandang atau kompos.",
  },
  {
    name: "Jagung & Sayuran",
    variety: "Bisi 18 / Keriting Lokal / Servo / Tajuk",
    costPerHa: 11009217,
    image: "/images/crop-hortikultura.jpg",
    imageAlt: "Hasil panen bawang merah, cabai merah, dan kompos organik di keranjang bambu",
    summary:
      "Pilihan bagus untuk selingan tanam: Jagung (Rp 11,01 jt/ha), Bawang Merah (Rp 10,31 jt/ha), Cabai Merah (Rp 10,28 jt/ha), dan Tomat (Rp 9,85 jt/ha) sesuai ketinggian dan musim.",
  },
];

export default function HomePage() {
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  const currentTab = SPACE_TABS[activeTabIdx];

  return (
    <div className="relative">
      {/* 1. Sticky Living Hero (covered like a sliding curtain on scroll) */}
      <HeroSection />

      {/* Sliding Curtain Wrapper */}
      <div
        id="curtain-content"
        className="relative z-10 bg-[#DFD7C9] shadow-[0_-24px_64px_rgba(17,38,23,0.42)]"
      >
      {/* 2. The Story / Konteks Wilayah (#DFD7C9) */}
      <section id="cerita-lahan" className="bg-[#DFD7C9] px-5 pt-24 pb-16 md:px-10 md:pt-32 md:pb-20">
        <div className="mx-auto max-w-6xl">
          <div className="md:ml-[24%] max-w-2xl">
            <BlurReveal>
              <p className="eyebrow-tag">
                <span className="h-1.5 w-1.5 rounded-full bg-[#303030]" />
                <span>Kenapa TaniCerdas Dibuat?</span>
              </p>
              <p className="mt-6 font-serif text-3xl font-light leading-[1.22] text-[#303030] md:text-[42px]">
                Petani di lereng Merapi butuh satu tempat bertanya yang praktis
                dan ramah — memadukan catatan 100 lahan Cangkringan, rincian
                modal tanam, serta penjelasan yang jujur apa adanya.
              </p>
              <div className="mt-8">
                <Link href="/metodologi" className="btn-drs-dashed">
                  Lihat Sumber Data
                </Link>
              </div>
            </BlurReveal>
          </div>
        </div>
      </section>

      {/* 2B. Three-Photo Staggered Showcase (Inspired by "The House Awaits") */}
      <section className="bg-[#DFD7C9] px-5 pb-24 pt-8 md:px-10 md:pb-32">
        <div className="mx-auto max-w-7xl">
          <BlurReveal className="text-center">
            <p className="eyebrow-tag">
              <span className="h-1.5 w-1.5 rounded-full bg-[#303030]" />
              <span>Gambaran Lapangan</span>
            </p>
            <h2 className="mt-3 font-serif text-4xl font-light uppercase leading-tight text-[#303030] md:text-5xl">
              Tiga Kondisi Lahan Merapi
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm text-[#5C584F]">
              Mulai dari sawah beririgasi lancar, kebun Salak Pondoh di lereng
              atas, sampai lahan tadah hujan di lima kalurahan Cangkringan.
            </p>
          </BlurReveal>

          <div className="mt-12 grid grid-cols-1 items-center gap-6 md:grid-cols-3">
            <div className="md:translate-y-4">
              <div className="overflow-hidden rounded-[6px] border border-[rgba(48,48,48,0.16)] bg-[#F2EADA]">
                <div className="bg-[#112617]">
                  <img
                    src="/images/segmen-a-padi.jpg"
                    alt="Persawahan beririgasi teknis Cangkringan"
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
                <p className="px-4 py-3 text-xs uppercase tracking-[0.1em] text-[#5C584F]">
                  Zona Menengah · Irigasi Teknis
                </p>
              </div>
            </div>

            <div className="md:-translate-y-4">
              <div className="overflow-hidden rounded-[6px] border border-[rgba(48,48,48,0.16)] bg-[#F2EADA]">
                <div className="bg-[#112617]">
                  <img
                    src="/images/segmen-b-salak.jpg"
                    alt="Kebun Salak Pondoh lereng atas Merapi"
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
                <p className="px-4 py-3 text-xs uppercase tracking-[0.1em] text-[#5C584F]">
                  Lereng Atas · Salak Pondoh &amp; C-Organik Tinggi
                </p>
              </div>
            </div>

            <div className="md:translate-y-4">
              <div className="overflow-hidden rounded-[6px] border border-[rgba(48,48,48,0.16)] bg-[#F2EADA]">
                <div className="bg-[#112617]">
                  <img
                    src="/images/segmen-c-palawija.jpg"
                    alt="Lahan kering terasering palawija dan hortikultura"
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
                <p className="px-4 py-3 text-xs uppercase tracking-[0.1em] text-[#5C584F]">
                  Lereng Bawah · Pembenahan Organik &amp; Mulsa
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Interactive 50/50 Split Panel ("How the Space Is Lived In") */}
      <section className="bg-[#DFD7C9] px-4 pb-20 md:px-8 md:pb-28">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 md:grid-cols-2">
          {/* Left Dark Forest Green Tab Selector */}
          <div className="flex min-h-[480px] flex-col justify-between rounded-[6px] bg-[#20462B] p-6 text-[#F2EADA] md:min-h-[600px] md:p-10">
            <div>
              <h2 className="font-serif text-3xl font-light leading-tight md:text-4xl">
                Mengenal Kelompok
                <br />
                Lahan Cangkringan
              </h2>

              <div className="mt-10 flex flex-col gap-2.5" role="tablist">
                {SPACE_TABS.map((tab, idx) => {
                  const active = idx === activeTabIdx;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTabIdx(idx)}
                      className={`flex min-h-[44px] items-center gap-3 text-left font-serif text-2xl font-light tracking-wide transition-all duration-300 md:text-[32px] ${
                        active
                          ? "translate-x-2 text-[#F2EADA]"
                          : "text-[#ADB19F]/60 hover:text-[#F2EADA]/85"
                      }`}
                    >
                      {active && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F2EADA] text-[#20462B]">
                          <ArrowRight className="h-3 w-3" />
                        </span>
                      )}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="mt-8 max-w-md text-sm leading-relaxed text-[#F2EADA]/90">
              {currentTab.description}
            </p>
          </div>

          {/* Right Photographic + Metrics Overlay Panel with Blur Crossfade */}
          <div
            key={currentTab.id}
            className="media-blur-enter relative flex min-h-[480px] flex-col justify-between overflow-hidden rounded-[6px] border border-[rgba(48,48,48,0.18)] bg-[#F2EADA] md:min-h-[600px]"
          >
            <div className="relative h-64 w-full overflow-hidden bg-[#112617] md:h-72">
              <img
                src={currentTab.image}
                alt={currentTab.imageAlt}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="flex flex-1 flex-col justify-between p-6 pt-2 md:p-8 md:pt-2">
              <div>
                <p className="eyebrow-tag">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#20462B]" />
                  <span>Ringkasan Data</span>
                </p>
                <h3 className="mt-2 font-serif text-3xl font-light text-[#303030]">
                  {currentTab.subtitle}
                </h3>

                <div className="mt-5 grid grid-cols-2 border-t border-[rgba(48,48,48,0.18)]">
                  {currentTab.metrics.map((m, i) => (
                    <div
                      key={m.k}
                      className={`border-b border-[rgba(48,48,48,0.18)] py-3.5 ${
                        i % 2 === 0
                          ? "border-r border-[rgba(48,48,48,0.18)] pr-3"
                          : "pl-4"
                      }`}
                    >
                      <p className="text-[11px] uppercase tracking-[0.1em] text-[#5C584F]">
                        {m.k}
                      </p>
                      <p className="mt-1 font-serif text-2xl font-normal text-[#20462B]">
                        {m.v}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <p className="max-w-xs text-xs text-[#5C584F]">
                  Pengelompokan lahan ini bersifat gambaran awal untuk membantu
                  diskusi, bukan kepastian mutlak.
                </p>
                <Link href={currentTab.ctaHref} className="btn-drs-primary">
                  {currentTab.ctaLabel}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Interactive Consultation Atelier (#tanya-tani) */}
      <section
        id="tanya-tani"
        className="border-t border-[rgba(48,48,48,0.18)] bg-[#DFD7C9] px-5 py-20 md:px-10 md:py-24"
      >
        <div className="mx-auto max-w-7xl">
          <BlurReveal>
            <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <p className="eyebrow-tag">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#20462B]" />
                  <span>Tanya Jawab Seputar Tani</span>
                </p>
                <h2 className="mt-3 font-serif text-4xl font-light uppercase tracking-tight text-[#303030] md:text-5xl">
                  Tanya Asisten TaniCerdas
                </h2>
              </div>
              <p className="max-w-md text-sm text-[#5C584F]">
                Semua hitungan biaya, info lahan, dan harga acuan diambil dari
                catatan data asli sehingga jawabannya jelas dan tidak mengarang.
              </p>
            </div>
          </BlurReveal>

          <Suspense
            fallback={
              <div className="rounded-[6px] border border-[rgba(48,48,48,0.2)] bg-[#F2EADA] p-6 text-sm text-[#5C584F]">
                Memuat ruang konsultasi...
              </div>
            }
          >
            <ChatAtelier />
          </Suspense>
        </div>
      </section>

      {/* 5. Editorial Crop Rows with Photographs ("Retreats Within These Walls") */}
      <section className="border-t border-[rgba(48,48,48,0.18)] bg-[#DFD7C9] px-5 py-20 md:px-10">
        <div className="mx-auto max-w-7xl">
          <BlurReveal className="text-center">
            <p className="eyebrow-tag">
              <span className="h-1.5 w-1.5 rounded-full bg-[#303030]" />
              <span>Perkiraan Modal &amp; Jenis Bibit</span>
            </p>
            <h2 className="mt-3 font-serif text-4xl font-light uppercase leading-tight text-[#303030] md:text-5xl">
              Tanaman Unggulan Cangkringan
            </h2>
          </BlurReveal>

          <div className="mt-14 border-t border-[rgba(48,48,48,0.2)]">
            {FEATURED_CROPS.map((crop) => (
              <div
                key={crop.name}
                className="grid grid-cols-1 gap-8 border-b border-[rgba(48,48,48,0.2)] py-10 md:grid-cols-12 md:items-center"
              >
                <BlurReveal className="flex flex-col justify-between md:col-span-6">
                  <div>
                    <h3 className="font-serif text-3xl font-light text-[#303030] md:text-4xl">
                      {crop.name}
                    </h3>
                    <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#5C584F]">
                      {crop.summary}
                    </p>
                    <div className="mt-6 flex flex-wrap gap-3">
                      <Link
                        href={`/kalkulator-biaya?komoditas=${encodeURIComponent(
                          crop.name === "Padi Sawah"
                            ? "Padi"
                            : crop.name === "Jagung & Sayuran"
                              ? "Jagung"
                              : crop.name
                        )}&luas=1`}
                        className="btn-drs-primary"
                      >
                        Hitung Biaya
                      </Link>
                      <Link href="/analisis-lahan" className="btn-drs-dashed">
                        Cek Kecocokan
                      </Link>
                    </div>
                  </div>

                  <div className="mt-8 grid grid-cols-2 border-t border-[rgba(48,48,48,0.18)] pt-4 text-sm">
                    <div className="pr-4">
                      <p className="text-xs text-[#5C584F]">Varietas Data</p>
                      <p className="mt-1 font-medium text-[#303030]">
                        {crop.variety}
                      </p>
                    </div>
                    <div className="border-l border-[rgba(48,48,48,0.18)] pl-4">
                      <p className="text-xs text-[#5C584F]">Modal / Hektar</p>
                      <p className="mt-1 font-medium text-[#20462B]">
                        {formatRupiah(crop.costPerHa)}
                      </p>
                    </div>
                  </div>
                </BlurReveal>

                <div className="md:col-span-6">
                  <div className="overflow-hidden rounded-[6px] border border-[rgba(48,48,48,0.16)] bg-[#112617]">
                    <img
                      src={crop.image}
                      alt={crop.imageAlt}
                      loading="lazy"
                      className="aspect-[16/10] w-full object-cover transition-transform duration-700 hover:scale-[1.02]"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Three-Column Architectural Pillars */}
      <section className="bg-[#DFD7C9]">
        <div className="mx-auto grid max-w-7xl grid-cols-1 border-t border-[rgba(48,48,48,0.2)] md:grid-cols-3">
          {[
            {
              eyebrow: "JUJUR PADA DATA",
              title: "Apa Adanya, Tidak Mengada-ada",
              text: "Kami tidak menampilkan tebakan hasil panen atau keuntungan karena data uji belum akurat dan data harga simulasi tidak masuk akal.",
            },
            {
              eyebrow: "KENAL TANAH SENDIRI",
              title: "Sesuai Kondisi Lereng Merapi",
              text: "Pengelompokan lahan hanya melihat ketinggian, pH, bahan organik, dan kehijauan tanaman di 5 kalurahan agar lebih masuk akal untuk petani.",
            },
            {
              eyebrow: "MUDAH DIHITUNG",
              title: "Rencana Modal yang Jelas",
              text: "Setiap hasil cek lahan langsung terhubung ke hitung biaya sesuai luas sawah Anda, lengkap dengan tombol bagikan ke WhatsApp.",
            },
          ].map((col, idx) => (
            <BlurReveal
              key={col.eyebrow}
              delay={idx * 0.08}
              className={`flex flex-col justify-between p-8 md:min-h-[260px] ${
                idx < 2
                  ? "border-b border-[rgba(48,48,48,0.2)] md:border-b-0 md:border-r"
                  : ""
              }`}
            >
              <div>
                <p className="eyebrow-tag">{col.eyebrow}</p>
                <h3 className="mt-2 font-serif text-2xl font-light text-[#303030]">
                  {col.title}
                </h3>
              </div>
              <p className="mt-8 text-sm leading-relaxed text-[#5C584F]">
                {col.text}
              </p>
            </BlurReveal>
          ))}
        </div>
      </section>

      {/* 7. Dark Atmospheric Scrollytelling Band (Lotus-Temple Inspired Photograph) */}
      <section className="relative overflow-hidden bg-[#112617] px-5 py-28 text-[#F2EADA] md:px-10 md:py-36">
        <img
          src="/images/merapi-amber-band.jpg"
          alt="Cahaya senja keemasan menembus kabut hutan lereng Merapi"
          loading="lazy"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#112617]/80 via-[#112617]/55 to-[#112617]/90"
        />

        <div className="relative z-10 mx-auto max-w-5xl">
          <BlurReveal className="text-center">
            <p className="eyebrow-tag-light">Keterbukaan Sistem</p>
            <h2 className="mt-4 font-serif text-4xl font-light uppercase leading-tight text-[#F2EADA] md:text-6xl">
              Jelas Sumbernya,
              <br />
              Jujur Keterbatasannya
            </h2>
          </BlurReveal>

          <div className="mt-20 space-y-16">
            {[
              {
                align: "left",
                eyebrow: "KELOMPOK LAHAN AWAL",
                title: "Bukan Pengganti Uji Lab",
                text: "Kelompok lahan membantu memberi gambaran cepat, lengkap dengan peringatan otomatis bila angka yang Anda masukkan berbeda jauh dari kondisi umum di Cangkringan.",
              },
              {
                align: "right",
                eyebrow: "CATATAN HAMA MASIH SEDIKIT",
                title: "Baru Ada 30 Catatan",
                text: "Wereng paling sering muncul (12 dari 30 catatan). Karena datanya masih sedikit, tetap lakukan pengecekan rutin langsung di sawah bersama PPL.",
              },
              {
                align: "left",
                eyebrow: "HARGA PEMBANDING RESMI",
                title: "Acuan BPS & Pemerintah",
                text: "Kami memakai acuan resmi harga gabah 2025 Rp 7.081/kg, HPP gabah Rp 6.500/kg, HPP jagung Rp 5.500/kg, serta rata-rata panen padi 4,635 ton/ha.",
              },
            ].map((beat) => (
              <BlurReveal
                key={beat.eyebrow}
                className={`max-w-md ${
                  beat.align === "right" ? "md:ml-auto" : ""
                }`}
              >
                <p className="eyebrow-tag-light">{beat.eyebrow}</p>
                <h3 className="mt-2 font-serif text-3xl font-light text-[#F2EADA]">
                  {beat.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#F2EADA]/85">
                  {beat.text}
                </p>
              </BlurReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Closing Editorial CTA + 2-Card Image Discovery Strip */}
      <section className="bg-[#DFD7C9] px-5 pt-24 pb-16 text-center md:px-10 md:pt-32">
        <BlurReveal className="mx-auto max-w-xl">
          <h2 className="font-serif text-4xl font-light uppercase leading-[1.08] text-[#303030] md:text-6xl">
            Siap Merencanakan Musim Tanam?
          </h2>
          <p className="mt-5 text-sm leading-relaxed text-[#5C584F]">
            Cek dulu kondisi pH dan ketinggian lahan Anda, atau hitung perkiraan
            modal tanam sebelum mulai menggarap sawah.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/analisis-lahan" className="btn-drs-primary">
              Cek Lahan Saya
            </Link>
            <Link href="/kalkulator-biaya" className="btn-drs-dashed">
              Hitung Biaya Tanam
            </Link>
          </div>
        </BlurReveal>

        <div className="mx-auto mt-16 grid max-w-7xl grid-cols-1 gap-4 text-left md:grid-cols-2">
          <Link
            href="/peta-kalurahan"
            className="group relative flex h-64 items-end overflow-hidden rounded-[6px] p-6 text-[#F2EADA] md:h-72"
          >
            <img
              src="/images/segmen-c-palawija.jpg"
              alt="Eksplorasi peta 5 kalurahan Cangkringan"
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#112617]/85 via-[#112617]/25 to-transparent" />
            <div className="relative z-10">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#F2EADA]/80">
                LIHAT WILAYAH
              </p>
              <p className="mt-1 font-serif text-4xl font-light uppercase">
                5 KALURAHAN
              </p>
            </div>
          </Link>

          <Link
            href="/kalkulator-biaya"
            className="group relative flex h-64 items-end overflow-hidden rounded-[6px] p-6 text-[#F2EADA] md:h-72"
          >
            <img
              src="/images/crop-hortikultura.jpg"
              alt="Kalkulator biaya dan rincian modal 6 tanaman"
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#112617]/85 via-[#112617]/25 to-transparent" />
            <div className="relative z-10">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#F2EADA]/80">
                HITUNG MODAL
              </p>
              <p className="mt-1 font-serif text-4xl font-light uppercase">
                BIAYA TANAM
              </p>
            </div>
          </Link>
        </div>
      </section>
      </div>
    </div>
  );
}

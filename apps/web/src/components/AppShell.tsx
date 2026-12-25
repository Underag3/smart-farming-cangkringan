"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUp, Menu, X } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Beranda", num: "1" },
  { href: "/analisis-lahan", label: "Analisis Lahan", num: "2" },
  { href: "/kalkulator-biaya", label: "Kalkulator Biaya", num: "3" },
  { href: "/peta-kalurahan", label: "Peta Kalurahan", num: "4" },
  { href: "/metodologi", label: "Metodologi", num: "5" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  function handleFooterAsk(e: React.FormEvent) {
    e.preventDefault();
    const q = quickQuery.trim();
    if (!q) return;
    setQuickQuery("");
    router.push(`/?q=${encodeURIComponent(q)}#tanya-tani`);
  }

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-ink">
      {/* Apple-Style Translucent Global Nav */}
      <header className="sticky top-0 z-40 border-b border-black/[0.08] bg-white/85 backdrop-blur-md font-sans">
        <div className="flex h-[48px] w-full items-center justify-between px-5 md:grid md:grid-cols-[1fr_auto_1fr] md:px-8">
          {/* Left: Brand at top-left corner */}
          <div className="flex items-center justify-self-start">
            <Link
              href="/"
              className="inline-flex min-h-0 items-center text-[15px] font-semibold tracking-[-0.02em] text-[#1d1d1f] transition-opacity hover:opacity-75"
            >
              TaniCerdas
            </Link>
          </div>

          {/* Center: Clean Horizontal Nav Links */}
          <nav
            aria-label="Navigasi desktop"
            className="hidden items-center justify-self-center gap-7 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex min-h-0 items-center text-[12px] tracking-[-0.01em] transition-colors ${
                    active
                      ? "font-semibold text-[#1d1d1f]"
                      : "font-normal text-[#1d1d1f]/75 hover:text-[#1d1d1f]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Pill CTA at top-right corner + Mobile Hamburger */}
          <div className="flex items-center justify-self-end gap-2">
            <Link
              href="/#tanya-tani"
              className="inline-flex min-h-0 items-center rounded-full bg-[#20462B] px-3.5 py-1.5 text-[12px] font-medium tracking-[-0.01em] text-white transition-colors hover:bg-[#1A3822]"
            >
              Konsultasi
            </Link>

            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label={drawerOpen ? "Tutup menu" : "Buka menu"}
              className="inline-flex h-9 w-9 min-h-0 items-center justify-center rounded-full text-[#1d1d1f] transition-colors hover:bg-black/5 md:hidden"
            >
              {drawerOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Apple-Style Frosted Fullscreen Menu */}
      {drawerOpen && (
        <div className="fixed inset-0 top-[48px] z-40 flex flex-col justify-between bg-white/95 px-6 py-8 backdrop-blur-xl md:hidden">
          <nav className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setDrawerOpen(false)}
                  className={`inline-flex min-h-[44px] items-center font-display text-[26px] font-semibold tracking-[-0.02em] transition-colors ${
                    active ? "text-[#20462B]" : "text-[#1d1d1f] hover:text-[#20462B]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="space-y-4 border-t border-black/10 pt-5">
            <div className="flex items-center justify-between text-xs text-[#6e6e73]">
              <span>Lereng Merapi · 100 Lahan Sampel</span>
              <span className="font-medium text-[#1d1d1f]">Cangkringan</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Link
                href="/#tanya-tani"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-black/15 bg-white text-sm font-medium text-[#1d1d1f]"
              >
                Konsultasi
              </Link>
              <Link
                href="/analisis-lahan"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#20462B] text-sm font-medium text-white"
              >
                Analisis Lahan
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Architectural Dark Pine Footer (#112617) */}
      <footer className="bg-[#112617] text-[#FFFFFF]">
        <div className="mx-auto max-w-[1400px] px-6 py-16 md:px-12">
          <div className="grid grid-cols-1 gap-12 md:grid-cols-12">
            {/* Col 1: Quick Ask Box */}
            <div className="md:col-span-5">
              <p className="eyebrow-tag-light">Pertanyaan Cepat</p>
              <h2 className="mt-4 max-w-sm font-display text-3xl font-semibold leading-snug tracking-[-0.02em] text-[#FFFFFF]">
                Cari informasi lahan atau biaya tanam di Cangkringan
              </h2>
              <form
                onSubmit={handleFooterAsk}
                className="mt-6 flex max-w-md items-center rounded-[4px] bg-[#2F4032] p-1.5"
              >
                <input
                  type="text"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="Contoh: biaya tanam salak 0,4 hektar"
                  className="min-h-[44px] flex-1 bg-transparent px-3 text-sm text-[#FFFFFF] placeholder:text-[#ADB19F] focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Kirim pertanyaan cepat"
                  className="flex h-10 w-10 min-h-[40px] shrink-0 items-center justify-center rounded-[4px] bg-white text-[#112617] transition-colors hover:bg-[#F5F5F4]"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>

            {/* Col 2: Metadata */}
            <div className="space-y-6 text-sm md:col-span-3">
              <div>
                <p className="text-xs text-[#ADB19F]">Wilayah Layanan</p>
                <p className="mt-1">Kecamatan Cangkringan, Sleman, DIY</p>
              </div>
              <div>
                <p className="text-xs text-[#ADB19F]">Program &amp; Penyusun</p>
                <p className="mt-1">Studi Independen Vinix7</p>
                <p className="text-[#ADB19F]">Mohammad Tyas Subianto</p>
              </div>
              <div>
                <p className="text-xs text-[#ADB19F]">Standar Data</p>
                <p className="mt-1 text-[#ADB19F]">
                  Tanpa pelacakan · Perhitungan transparan · Acuan resmi BPS
                </p>
              </div>
            </div>

            {/* Col 3: Numbered Sitemap (1-5) */}
            <div className="md:col-span-4">
              <p className="text-xs text-[#ADB19F]">Menu Halaman</p>
              <div className="mt-3 border-t border-[#FFFFFF]/15">
                {NAV_ITEMS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group flex items-center gap-6 border-b border-[#FFFFFF]/15 py-3.5 transition-colors hover:bg-[#FFFFFF]/5"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#FFFFFF]/25 text-xs text-[#ADB19F] transition-colors group-hover:border-[#FFFFFF] group-hover:text-[#FFFFFF]">
                      {item.num}
                    </span>
                    <span className="text-lg font-normal text-[#FFFFFF]">
                      {item.label}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-[#FFFFFF]/15 pt-6 text-xs text-[#ADB19F]">
            <p>© TaniCerdas Cangkringan 2026</p>
            <div className="flex items-center gap-6">
              <Link
                href="/metodologi"
                className="inline-flex min-h-[36px] items-center hover:text-[#FFFFFF]"
              >
                Audit Data &amp; Batasan
              </Link>
              <button
                type="button"
                onClick={scrollToTop}
                className="inline-flex min-h-[36px] items-center gap-1.5 hover:text-[#FFFFFF]"
              >
                <span>Kembali ke atas</span>
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

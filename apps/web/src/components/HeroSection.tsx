"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { BlurReveal } from "@/components/BlurReveal";

export function HeroSection() {
  const mediaRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const [heroCovered, setHeroCovered] = useState(false);

  useEffect(() => {
    const media = mediaRef.current;
    const content = contentRef.current;
    const veil = veilRef.current;
    const curtain = document.getElementById("curtain-content");
    if (!media || !content || !veil || !curtain) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) return;

    let active = true;
    let revertCtx: (() => void) | null = null;

    async function initParallax() {
      const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (!active || !mediaRef.current) return;

      gsap.registerPlugin(ScrollTrigger);
      const ctx = gsap.context(() => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: curtain,
            start: "top bottom",
            end: "top top",
            scrub: true,
            onLeave: () => setHeroCovered(true),
            onEnterBack: () => setHeroCovered(false),
          },
        });

        tl.to(media, { yPercent: 6, force3D: true, ease: "none" }, 0)
          .to(content, { y: -28, opacity: 0.35, force3D: true, ease: "none" }, 0)
          .to(veil, { opacity: 0.55, ease: "none" }, 0);
      });

      revertCtx = () => ctx.revert();
    }

    initParallax().catch(() => {});

    return () => {
      active = false;
      if (revertCtx) revertCtx();
    };
  }, []);

  return (
    <section
      className={`sticky top-[48px] z-0 h-[calc(100vh-48px)] w-full overflow-hidden bg-[#112617] text-[#FFFFFF] ${
        heroCovered ? "hero-paused" : ""
      }`}
    >
      {/* Moving Landscape Layer (oversized vertically to prevent top gap during parallax) */}
      <div
        ref={mediaRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-[10%] -bottom-[10%]"
      >
        <img
          src="/images/hero-merapi.webp"
          alt="Lanskap pertanian terasering lereng Gunung Merapi di Cangkringan saat fajar"
          decoding="async"
          fetchPriority="high"
          className="hero-kenburns h-full w-full object-cover"
        />

        {/* Localized Merapi Summit Plume / Asap Kawah (pure soft radial gradient without heavy blur filter) */}
        <div
          className="crater-plume-a absolute left-[24%] top-[4%] h-28 w-48 rounded-full md:h-32 md:w-56"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(240, 244, 242, 0.30) 0%, rgba(225, 232, 229, 0.12) 45%, transparent 74%)",
          }}
        />
        <div
          className="crater-plume-b absolute left-[26%] top-[6%] h-24 w-44 rounded-full md:h-28 md:w-52"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(240, 244, 242, 0.25) 0%, rgba(225, 232, 229, 0.08) 48%, transparent 74%)",
          }}
        />

        {/* Subtle Drifting Valley Mist Ribbon A */}
        <div
          className="mist-layer-a absolute -left-[10%] top-[36%] h-28 w-[120%] md:h-32"
          style={{
            background:
              "radial-gradient(ellipse 30% 52% at 32% 50%, rgba(235, 241, 238, 0.18) 0%, transparent 72%), radial-gradient(ellipse 34% 52% at 72% 48%, rgba(235, 241, 238, 0.15) 0%, transparent 72%)",
          }}
        />

        {/* Subtle Drifting Valley Mist Ribbon B */}
        <div
          className="mist-layer-b absolute -left-[10%] top-[46%] h-28 w-[120%] md:h-32"
          style={{
            background:
              "radial-gradient(ellipse 32% 48% at 52% 50%, rgba(235, 241, 238, 0.15) 0%, transparent 72%)",
          }}
        />
      </div>

      {/* Base Botanical Contrast Scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#112617]/65 via-[#112617]/20 to-[#112617]/85"
      />

      {/* Scroll-Driven Darkening Veil as Next Section Slides Over */}
      <div
        ref={veilRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#112617] opacity-0"
      />

      {/* Foreground Typography & Dual CTAs */}
      <div
        ref={contentRef}
        className="relative z-10 mx-auto flex h-full w-full max-w-[1400px] flex-col justify-between px-6 md:px-12"
      >
        <div className="flex items-start justify-between pt-7 md:pt-8">
          <BlurReveal immediate y={16}>
            <h1 className="font-display text-[42px] font-semibold uppercase leading-none tracking-[-0.03em] text-[#FFFFFF] drop-shadow-sm sm:text-6xl md:text-[74px]">
              TANICERDAS
            </h1>
          </BlurReveal>
          <p className="vertical-display font-display text-[24px] font-semibold uppercase leading-none tracking-[0.04em] text-[#FFFFFF]/95 sm:text-4xl md:text-[52px]">
            CANGKRINGAN
          </p>
        </div>

        <div className="flex flex-col justify-between gap-8 pb-8 md:flex-row md:items-end md:pb-10">
          <BlurReveal immediate delay={0.12} className="max-w-xl">
            <p className="font-display text-3xl font-semibold leading-[1.12] tracking-[-0.02em] text-[#FFFFFF] md:text-[40px]">
              Informasi Lahan &amp; Estimasi Biaya Tanam Cangkringan
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
              <Link href="/analisis-lahan" className="btn-drs-primary">
                Analisis Lahan
              </Link>
              <a href="#tanya-tani" className="btn-drs-dashed-light">
                Konsultasi
              </a>
            </div>
          </BlurReveal>

          <a
            href="#cerita-lahan"
            className="inline-flex items-center gap-3 self-end text-xs tracking-wide text-[#FFFFFF]/90 hover:text-[#FFFFFF]"
          >
            <span>Gulir ke bawah</span>
            <ArrowDown className="h-4 w-4 arrows-bounce" />
          </a>
        </div>
      </div>
    </section>
  );
}

import { AlertCircle, Info } from "lucide-react";

interface DisclaimerBannerProps {
  title?: string;
  message?: string;
  variant?: "info" | "warning";
}

export function DisclaimerBanner({
  title = "Catatan Penting",
  message = "Pengelompokan lahan ini merupakan analisis awal untuk membantu perencanaan, bukan pengganti uji laboratorium tanah. Tetap disarankan berkonsultasi dengan penyuluh pertanian (PPL) kalurahan sebelum mengambil keputusan budidaya.",
  variant = "info",
}: DisclaimerBannerProps) {
  const isWarning = variant === "warning";

  return (
    <div
      role="note"
      className={`rounded-2xl border px-5 py-4 transition-colors ${
        isWarning
          ? "border-[#B45309]/20 bg-[#FFFBEB]"
          : "border-black/[0.06] bg-[#F5F5F7]"
      }`}
    >
      <div className="flex items-start gap-3.5">
        <span
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
            isWarning
              ? "bg-[#FEF3C7] text-[#B45309]"
              : "bg-white text-[#20462B] ring-1 ring-black/[0.06]"
          }`}
        >
          {isWarning ? (
            <AlertCircle className="h-4 w-4" />
          ) : (
            <Info className="h-4 w-4" />
          )}
        </span>
        <div className="min-w-0 text-[13px] leading-relaxed">
          <p
            className={`font-semibold tracking-[-0.01em] ${
              isWarning ? "text-[#92400E]" : "text-[#1D1D1F]"
            }`}
          >
            {title}
          </p>
          <p
            className={`mt-0.5 ${
              isWarning ? "text-[#78350F]/90" : "text-[#515154]"
            }`}
          >
            {message}
          </p>
        </div>
      </div>
    </div>
  );
}

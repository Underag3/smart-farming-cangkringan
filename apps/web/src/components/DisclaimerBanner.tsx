import { AlertTriangle } from "lucide-react";

interface DisclaimerBannerProps {
  title?: string;
  message?: string;
}

export function DisclaimerBanner({
  title = "Catatan Penting",
  message = "Pengelompokan lahan ini merupakan analisis awal untuk membantu perencanaan, bukan pengganti uji laboratorium tanah. Tetap disarankan berkonsultasi dengan penyuluh pertanian (PPL) kalurahan sebelum mengambil keputusan budidaya.",
}: DisclaimerBannerProps) {
  return (
    <div
      role="note"
      className="rounded-[4px] border border-dashed border-[#8D6E63] bg-white p-4 text-[#303030] shadow-[0_2px_12px_rgba(17,38,23,0.06)]"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
        <div className="text-sm leading-relaxed">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8D6E63]">
            {title}
          </p>
          <p className="mt-1 text-[#303030]">{message}</p>
        </div>
      </div>
    </div>
  );
}

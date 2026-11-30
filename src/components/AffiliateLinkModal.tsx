import React, { useState, useEffect } from "react";
import QRCode from "qrcode";
import {
  Link2,
  Copy,
  Check,
  QrCode,
  X,
  Save,
  Download,
} from "lucide-react";
import { ProductItem } from "../types";
import { apiClient } from "../services/apiClient";

interface AffiliateLinkModalProps {
  product: ProductItem | null;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

export const AffiliateLinkModal: React.FC<AffiliateLinkModalProps> = ({
  product,
  onClose,
  onNotify,
}) => {
  const [subId, setSubId] = useState("tiktok_affiliate_01");
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [savedShortUrl, setSavedShortUrl] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const cleanSub = subId.trim() || "voom_default";
  const separator = product?.product_link?.includes("?") ? "&" : "?";
  const fullAffiliateUrl = product
    ? `${product.product_link}${separator}sub_id=${encodeURIComponent(
        cleanSub
      )}&utm_source=voom_affiliate&utm_medium=video_916`
    : "";

  const shortUrl =
    savedShortUrl ||
    (product
      ? `https://voom.link/${product.marketplace}/${product.id.slice(
          -6
        )}?s=${encodeURIComponent(cleanSub)}`
      : "");

  useEffect(() => {
    setSavedShortUrl(null);
  }, [product?.id, subId]);

  useEffect(() => {
    if (!product || !fullAffiliateUrl) return;
    let active = true;
    QRCode.toDataURL(fullAffiliateUrl, { width: 260, margin: 2 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [product, fullAffiliateUrl]);

  if (!product) return null;

  const handleSaveAndCopy = async (text: string) => {
    setIsSaving(true);
    try {
      const res = await apiClient.v2.affiliateLinks.create({
        product_id: product.id,
        product_link: product.product_link,
        marketplace: product.marketplace,
        sub_id: cleanSub,
      });
      if (res?.link) {
        setSavedShortUrl(res.link.short_url);
        if (res.link.qr_data_url) setQrDataUrl(res.link.qr_data_url);
        navigator.clipboard?.writeText(res.link.short_url);
      } else {
        navigator.clipboard?.writeText(text);
      }
      setCopied(true);
      if (onNotify) onNotify(`สร้างและคัดลอกลิงก์ Sub-ID "${cleanSub}" ลงระบบเรียบร้อย`);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      navigator.clipboard?.writeText(text);
      setCopied(true);
      if (onNotify) onNotify("คัดลอกลิงก์ Affiliate พร้อม Sub-ID สำเร็จแล้ว");
      setTimeout(() => setCopied(false), 2500);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#12131C] border border-cyan-500/30 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                สร้างลิงก์ Affiliate & Sub-ID Tracking
              </h3>
              <p className="text-[11px] text-zinc-400 font-mono">
                DEEP LINK GENERATOR · {product.marketplace.toUpperCase()}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-500 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Product Brief */}
        <div className="flex items-center gap-3 p-3 rounded-xl bg-zinc-900 border border-zinc-800">
          <img
            src={product.image_url}
            alt={product.product_name}
            className="w-12 h-12 rounded-lg object-cover border border-zinc-700 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-bold text-white truncate">
              {product.product_name}
            </h4>
            <div className="flex items-center gap-2 text-[11px] text-zinc-400 mt-0.5">
              <span className="text-cyan-400 font-semibold">{product.price}</span>
              <span>·</span>
              <span className="text-emerald-400">
                คอมมิชชัน {product.commission_rate} (~{product.estimated_commission_thb}฿)
              </span>
            </div>
          </div>
        </div>

        {/* Sub-ID Customizer */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
            <span>ระบุรหัส Sub-ID ติดตามยอดคลิก (Campaign Tag):</span>
            <span className="text-[11px] text-zinc-500 font-mono">Tracked</span>
          </label>
          <input
            type="text"
            value={subId}
            onChange={(e) => setSubId(e.target.value)}
            placeholder="e.g. tiktok_promo_nov, reels_video_02"
            className="w-full text-xs px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-mono placeholder-zinc-500 focus:outline-none focus:border-cyan-400"
          />
        </div>

        {/* Short Link Output */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-zinc-300">
            ลิงก์สั้นพร้อมปักตะกร้า (Voom Short Link):
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={shortUrl}
              className="flex-1 text-xs px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-cyan-300 font-mono select-all"
            />
            <button
              onClick={() => handleSaveAndCopy(shortUrl)}
              disabled={isSaving}
              className="px-3.5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {copied ? (
                <Check className="w-4 h-4" />
              ) : isSaving ? (
                <Save className="w-4 h-4 animate-pulse" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>{copied ? "บันทึก & คัดลอกแล้ว" : "บันทึก & คัดลอก"}</span>
            </button>
          </div>
        </div>

        {/* Full Deep Link */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-zinc-400">
            Full Deep Link (Direct to App):
          </label>
          <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-900 text-[11px] font-mono text-zinc-400 break-all select-all">
            {fullAffiliateUrl}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
          <button
            onClick={() => setShowQr(!showQr)}
            className="text-xs text-zinc-400 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <QrCode className="w-4 h-4 text-cyan-400" />
            <span>{showQr ? "ซ่อน QR Code" : "แสดง QR Code สำหรับสแกนจริง"}</span>
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs bg-zinc-800 hover:bg-zinc-700 text-white font-semibold cursor-pointer"
          >
            เสร็จสิ้น
          </button>
        </div>

        {showQr && (
          <div className="p-4 bg-white rounded-xl text-center space-y-2 max-w-[230px] mx-auto shadow-lg">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR Code for ${product.product_name}`}
                className="w-44 h-44 mx-auto rounded-lg border border-zinc-200"
              />
            ) : (
              <div className="w-44 h-44 bg-zinc-100 mx-auto rounded-lg flex items-center justify-center border border-zinc-300">
                <QrCode className="w-28 h-28 text-black" />
              </div>
            )}
            <p className="text-[10px] text-zinc-700 font-mono">
              Scan to Open in {product.marketplace.toUpperCase()} ({cleanSub})
            </p>
            {qrDataUrl && (
              <a
                href={qrDataUrl}
                download={`qr-${product.marketplace}-${cleanSub}.png`}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-700 hover:underline"
              >
                <Download className="w-3 h-3" />
                <span>ดาวน์โหลด QR PNG</span>
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

import React from "react";
import { ShoppingBag, X } from "lucide-react";
import { MarketplaceType } from "../types";

import { MarketplaceType } from "../types";

export interface MarketplaceAccount {
  marketplace: MarketplaceType;
  label: string;
  provider_name: string;
  status: "connected" | "disconnected";
  affiliate_id: string;
  sub_id_tag: string;
  logged_in_email: string;
  app_key_masked: string;
  commission_tier: string;
  auto_pull_enabled: boolean;
  last_synced_at: string;
}

export interface PulledAffiliateProduct {
  id: string;
  marketplace: MarketplaceType;
  product_name: string;
  brand: string;
  price: string;
  original_price: string;
  commission_rate: string;
  estimated_commission: string;
  sold_count: string;
  affiliate_link: string;
  thumbnail_url: string;
  category: string;
  key_benefits: string[];
  angle_suggestion: string;
}

interface MarketplaceAffiliateModalProps {
  isOpen: boolean;
  initialMarketplace?: MarketplaceType;
  accounts: MarketplaceAccount[];
  products: PulledAffiliateProduct[];
  onClose: () => void;
  onUpdated: (
    accounts: MarketplaceAccount[],
    products: PulledAffiliateProduct[]
  ) => void;
  onSelectProductForStudio?: (product: PulledAffiliateProduct, autoRender?: boolean) => void;
  onNotify: (msg: string) => void;
}

export const MarketplaceAffiliateModal: React.FC<
  MarketplaceAffiliateModalProps
> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
      <div className="relative my-8 w-full max-w-xl rounded-2xl border border-zinc-800 bg-[#141419] p-6 shadow-2xl">
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-zinc-800 pb-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-mono-tabular text-amber-400">
              <ShoppingBag className="h-4 w-4" />
              <span>MARKETPLACE INTEGRATION · NOT ACTIVATED</span>
            </div>
            <h2 className="text-lg font-extrabold text-white">
              ยังไม่เปิดการเชื่อมต่อ Shopee / Lazada
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="rounded-xl bg-zinc-900 p-2 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3 text-sm leading-6 text-zinc-300">
          <p>
            ยังไม่มี Official Marketplace API/OAuth ที่ผ่านการตรวจสอบและทดสอบกับบัญชีจริง
            จึงไม่สามารถยืนยันสถานะบัญชี ราคา ค่าคอมมิชชัน ยอดขาย หรือรายการสินค้าสดได้
          </p>
          <p>
            เพื่อป้องกันข้อมูลบัญชีและ API credentials หน้านี้ไม่รับอีเมล Affiliate ID,
            Sub-ID, App Key หรือ OAuth token ผ่าน Browser
          </p>
          <p>
            การเปิดใช้งานจะต้องใช้ Official API scopes, callback/redirect allowlist,
            server-side encrypted token storage, refresh/revoke และ Provider end-to-end tests
          </p>
        </div>
        <div className="mt-6 flex items-center justify-between border-t border-zinc-800 pt-4">
          <span className="text-xs font-semibold text-amber-400">
            NOT CONNECTED · READINESS BLOCKED
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-800"
          >
            ปิด
          </button>
        </div>
      </div>
    </div>
  );
};

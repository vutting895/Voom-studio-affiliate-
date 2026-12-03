import React, { useState } from 'react';
import { ShoppingBag, Tag, ArrowRight, ShieldCheck, CheckCircle2, Sparkles, Percent } from 'lucide-react';
import { CartItem, CartItemRow } from './CartItemRow';

interface CartSummaryViewProps {
  items: CartItem[];
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRemove: (id: string) => void;
  onClearCart: () => void;
  onCheckoutComplete: (orderDetails: any) => void;
  onClose?: () => void;
}

export const CartSummaryView: React.FC<CartSummaryViewProps> = ({
  items,
  onUpdateQuantity,
  onRemove,
  onClearCart,
  onCheckoutComplete,
  onClose,
}) => {
  const [promoCode, setPromoCode] = useState('');
  const [appliedDiscountRate, setAppliedDiscountRate] = useState(0);
  const [promoMessage, setPromoMessage] = useState<string | null>(null);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [orderCompleted, setOrderCompleted] = useState(false);
  const [completedOrderData, setCompletedOrderData] = useState<any>(null);

  const parsePrice = (priceStr?: string) => {
    if (!priceStr) return 0;
    const clean = priceStr.replace(/[^0-9.]/g, '');
    return parseFloat(clean) || 0;
  };

  const subtotal = items.reduce((sum, item) => {
    return sum + parsePrice(item.product.price) * item.quantity;
  }, 0);

  // Marketplace & promo discount logic
  const hasShopee = items.some((i) => i.marketplace === 'shopee');
  const hasLazada = items.some((i) => i.marketplace === 'lazada');

  let marketplaceDiscount = 0;
  if (subtotal >= 1500 && hasShopee) {
    marketplaceDiscount += subtotal * 0.1; // Shopee 10% flash discount
  } else if (subtotal >= 1000 && hasLazada) {
    marketplaceDiscount += 50; // Lazada voucher
  }

  const promoDiscount = subtotal * appliedDiscountRate;
  const totalDiscount = Math.min(subtotal, marketplaceDiscount + promoDiscount);
  const shippingFee = subtotal > 1000 || subtotal === 0 ? 0 : 45;
  const grandTotal = Math.max(0, subtotal - totalDiscount + shippingFee);

  const totalCommission = items.reduce((sum, item) => {
    const comm = (item.product as any).estimated_commission_thb || 50;
    return sum + comm * item.quantity;
  }, 0);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoCode.trim().toUpperCase();
    if (code === 'VOOM50' || code === 'VOOM2026') {
      setAppliedDiscountRate(0.05);
      setPromoMessage('ใช้โค้ดส่วนลด 5% สำเร็จ!');
    } else if (code === 'SHOPEE10' || code === 'LAZADA10') {
      setAppliedDiscountRate(0.1);
      setPromoMessage('ใช้โค้ดส่วนลด 10% สำเร็จ!');
    } else {
      setPromoMessage('รหัสส่วนลดไม่ถูกต้อง');
      setAppliedDiscountRate(0);
    }
  };

  const handleExecuteCheckout = () => {
    setIsCheckingOut(true);
    setTimeout(() => {
      const order = {
        order_id: `VOOM_ORD_${Math.floor(100000 + Math.random() * 900000)}`,
        items,
        subtotal,
        totalDiscount,
        shippingFee,
        grandTotal,
        totalCommission,
        created_at: new Date().toISOString(),
      };
      setCompletedOrderData(order);
      setOrderCompleted(true);
      setIsCheckingOut(false);
      onCheckoutComplete(order);
    }, 1200);
  };

  if (orderCompleted && completedOrderData) {
    return (
      <div className="bg-[#141419] border border-emerald-500/40 rounded-2xl p-8 max-w-2xl mx-auto text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/40">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h3 className="text-2xl font-extrabold text-white">สั่งซื้อและสร้างลิงก์ Affiliate สำเร็จ!</h3>
          <p className="text-sm text-zinc-400">
            หมายเลขคำสั่งซื้อ: <span className="text-[#06B6D4] font-mono font-bold">{completedOrderData.order_id}</span>
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 text-left space-y-2 text-xs font-mono-tabular">
          <div className="flex justify-between text-zinc-300">
            <span>จำนวนสินค้าในตะกร้า:</span>
            <span className="font-bold text-white">{items.reduce((s, i) => s + i.quantity, 0)} ชิ้น</span>
          </div>
          <div className="flex justify-between text-zinc-300">
            <span>ยอดชำระสุทธิ:</span>
            <span className="font-bold text-emerald-400">฿{completedOrderData.grandTotal.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-zinc-300">
            <span>ค่าคอมมิชชั่น Affiliate คาดการณ์:</span>
            <span className="font-bold text-[#06B6D4]">~฿{completedOrderData.totalCommission.toLocaleString()}</span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-4 pt-2">
          <button
            onClick={() => {
              onClearCart();
              setOrderCompleted(false);
              if (onClose) onClose();
            }}
            className="px-6 py-2.5 rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] text-xs font-bold transition-all cursor-pointer"
          >
            กลับสู่หน้าร้านค้า / สร้างออร์เดอร์ใหม่
          </button>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="bg-[#141419] border border-zinc-800 rounded-2xl p-12 text-center space-y-4 max-w-xl mx-auto">
        <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-zinc-500">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-white">ตะกร้าสินค้าของคุณว่างเปล่า</h3>
          <p className="text-xs text-zinc-400">
            เลือกสินค้าคุณภาพจาก Shopee หรือ Lazada ในหน้าจัดการสินค้าหรือหน้าแคมเปญเพื่อเพิ่มลงตะกร้า
          </p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            เลือกซื้อสินค้าต่อ
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Itemized List */}
      <div className="lg:col-span-2 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#06B6D4]" />
            <h3 className="text-base font-extrabold text-white">
              ตะกร้าสินค้า ({items.reduce((s, i) => s + i.quantity, 0)} ชิ้น)
            </h3>
          </div>
          <button
            onClick={onClearCart}
            className="text-xs text-zinc-400 hover:text-red-400 transition-colors cursor-pointer"
          >
            ล้างตะกร้าทั้งหมด
          </button>
        </div>

        <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
          {items.map((item) => (
            <CartItemRow
              key={item.id}
              item={item}
              onUpdateQuantity={onUpdateQuantity}
              onRemove={onRemove}
            />
          ))}
        </div>
      </div>

      {/* Summary & Checkout Column */}
      <div className="bg-[#141419] border border-zinc-800 rounded-2xl p-6 space-y-6 h-fit">
        <h4 className="text-sm font-extrabold text-white uppercase tracking-wider">
          สรุปยอดคำสั่งซื้อ & ส่วนลด Marketplace
        </h4>

        {/* Promo Code Form */}
        <form onSubmit={handleApplyPromo} className="space-y-2">
          <label className="text-xs text-zinc-400 flex items-center gap-1">
            <Tag className="w-3.5 h-3.5 text-[#06B6D4]" />
            <span>รหัสส่วนลด / โค้ดโปรโมชั่น (เช่น VOOM50)</span>
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value)}
              placeholder="กรอกโค้ดส่วนลด"
              className="flex-1 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#06B6D4]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              ใช้โค้ด
            </button>
          </div>
          {promoMessage && (
            <p className={`text-[11px] ${appliedDiscountRate > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {promoMessage}
            </p>
          )}
        </form>

        {/* Calculations */}
        <div className="space-y-3 pt-4 border-t border-zinc-800 text-xs font-mono-tabular">
          <div className="flex justify-between text-zinc-400">
            <span>ราคารวมสินค้า (Subtotal):</span>
            <span className="text-white font-semibold">฿{subtotal.toLocaleString()}</span>
          </div>

          {marketplaceDiscount > 0 && (
            <div className="flex justify-between text-orange-400">
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>ส่วนลด Marketplace Tier:</span>
              </span>
              <span>-฿{marketplaceDiscount.toLocaleString()}</span>
            </div>
          )}

          {promoDiscount > 0 && (
            <div className="flex justify-between text-emerald-400">
              <span className="flex items-center gap-1">
                <Percent className="w-3.5 h-3.5" />
                <span>ส่วนลดโค้ดโปรโมชั่น:</span>
              </span>
              <span>-฿{promoDiscount.toLocaleString()}</span>
            </div>
          )}

          <div className="flex justify-between text-zinc-400">
            <span>ค่าจัดส่ง (Shipping):</span>
            <span>{shippingFee === 0 ? 'ฟรี (ส่งฟรีทั่วไทย)' : `฿${shippingFee}`}</span>
          </div>

          <div className="pt-3 border-t border-zinc-800 flex justify-between text-sm font-extrabold text-white">
            <span>ยอดชำระสุทธิ (Grand Total):</span>
            <span className="text-[#06B6D4] text-base">฿{grandTotal.toLocaleString()}</span>
          </div>

          <div className="pt-2 flex justify-between text-xs text-emerald-400 bg-emerald-950/30 p-2.5 rounded-xl border border-emerald-500/20">
            <span>ค่าคอมมิชชั่น Affiliate คาดการณ์:</span>
            <span className="font-bold">~฿{totalCommission.toLocaleString()}</span>
          </div>
        </div>

        {/* Security & Trust Guarantee */}
        <div className="flex items-center gap-2 text-[11px] text-zinc-400 bg-zinc-900/60 p-3 rounded-xl border border-zinc-800">
          <ShieldCheck className="w-4 h-4 text-[#06B6D4] shrink-0" />
          <span>ระบบชำระเงินปลอดภัยผ่าน API Shopee & Lazada Affiliate Network รองรับเก็บเงินปลายทาง</span>
        </div>

        {/* Checkout CTA Button */}
        <button
          onClick={handleExecuteCheckout}
          disabled={isCheckingOut || items.length === 0}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-[#06B6D4] to-indigo-600 hover:from-[#22d3ee] hover:to-indigo-500 text-[#0E0E11] text-xs font-extrabold tracking-wide uppercase transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg disabled:opacity-50"
        >
          <span>{isCheckingOut ? 'กำลังดำเนินการสั่งซื้อ...' : 'ยืนยันสั่งซื้อ & สร้างลิงก์ Affiliate'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

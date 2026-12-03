import React from 'react';
import { Trash2, Plus, Minus, Store } from 'lucide-react';
import { MarketplaceType } from '../types';

export interface CartItem {
  id: string;
  product: {
    id: string;
    product_name: string;
    marketplace: MarketplaceType;
    price: string;
    image_url: string;
    brand?: string;
    commission_rate_num?: number;
    estimated_commission_thb?: number;
  };
  quantity: number;
  marketplace: MarketplaceType;
}

interface CartItemRowProps {
  item: CartItem;
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRemove: (id: string) => void;
}

export const CartItemRow: React.FC<CartItemRowProps> = ({
  item,
  onUpdateQuantity,
  onRemove,
}) => {
  const parsePrice = (priceStr?: string) => {
    if (!priceStr) return 0;
    const clean = priceStr.replace(/[^0-9.]/g, '');
    return parseFloat(clean) || 0;
  };

  const unitPrice = parsePrice(item.product.price);
  const subtotal = unitPrice * item.quantity;
  const isShopee = item.marketplace === 'shopee';

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl bg-[#141419] border border-zinc-800 hover:border-zinc-700 transition-colors">
      <div className="flex items-center gap-3.5 w-full sm:w-auto">
        <div className="w-16 h-16 rounded-lg bg-zinc-900 border border-zinc-800 overflow-hidden shrink-0 relative flex items-center justify-center">
          {item.product.image_url ? (
            <img
              src={item.product.image_url}
              alt={item.product.product_name}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <Store className="w-6 h-6 text-zinc-600" />
          )}
          <span
            className={`absolute top-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
              isShopee ? 'bg-orange-500 text-white' : 'bg-blue-600 text-white'
            }`}
          >
            {item.marketplace}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-[11px] text-zinc-400 font-mono-tabular">
            <span>รหัสสินค้า: {item.product.id}</span>
            <span>·</span>
            <span className={isShopee ? 'text-orange-400' : 'text-blue-400'}>
              {isShopee ? 'Shopee Thailand' : 'Lazada Thailand'}
            </span>
          </div>
          <h4 className="text-sm font-bold text-white truncate max-w-xs sm:max-w-md mt-0.5">
            {item.product.product_name}
          </h4>
          <div className="text-xs text-zinc-400 mt-1 font-mono-tabular">
            ราคาต่อชิ้น: <span className="text-white font-semibold">{item.product.price}</span>
            {item.product.estimated_commission_thb ? (
              <span className="ml-2 text-emerald-400 font-medium">
                (ค่าคอมฯ ~฿{item.product.estimated_commission_thb * item.quantity})
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-6 w-full sm:w-auto pt-3 sm:pt-0 border-t sm:border-t-0 border-zinc-800">
        {/* Quantity Stepper */}
        <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-700/80 rounded-lg p-1">
          <button
            onClick={() => onUpdateQuantity(item.id, Math.max(1, item.quantity - 1))}
            className="w-7 h-7 rounded flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            title="ลดจำนวน"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="w-8 text-center text-xs font-bold text-white font-mono-tabular">
            {item.quantity}
          </span>
          <button
            onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
            className="w-7 h-7 rounded flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            title="เพิ่มจำนวน"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Subtotal */}
        <div className="text-right min-w-[90px]">
          <div className="text-xs text-zinc-400">รวม</div>
          <div className="text-sm font-extrabold text-[#06B6D4] font-mono-tabular">
            ฿{subtotal.toLocaleString()}
          </div>
        </div>

        {/* Remove Button */}
        <button
          onClick={() => onRemove(item.id)}
          className="p-2 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
          title="ลบออกจากตะกร้า"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

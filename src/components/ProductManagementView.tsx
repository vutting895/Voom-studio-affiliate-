import React, { useState, useEffect, useCallback } from "react";
import {
  ShoppingBag,
  Search,
  Link2,
  Sparkles,
  Eye,
  Plus,
  Video,
  Trash2,
  X,
  RefreshCw,
} from "lucide-react";
import { ProductItem, MarketplaceType } from "../types";
import { AffiliateLinkModal } from "./AffiliateLinkModal";
import { apiClient } from "../services/apiClient";

interface ProductManagementViewProps {
  onNavigateTo: (view: string, payload?: any) => void;
  onNotify: (msg: string) => void;
  onAddToCart?: (product: ProductItem) => void;
}

export const ProductManagementView: React.FC<ProductManagementViewProps> = ({
  onNavigateTo,
  onNotify,
  onAddToCart,
}) => {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const demoProductCount = products.filter((p) => p.record_source === "demo_seed").length;
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMarketplace, setSelectedMarketplace] = useState<string>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [activeProductForLink, setActiveProductForLink] = useState<ProductItem | null>(null);
  const [selectedProductDetails, setSelectedProductDetails] = useState<ProductItem | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Add Product Form State
  const [newName, setNewName] = useState("");
  const [newBrand, setNewBrand] = useState("");
  const [newMarketplace, setNewMarketplace] = useState<MarketplaceType>("shopee");
  const [newPrice, setNewPrice] = useState("990");
  const [newRate, setNewRate] = useState("15");
  const [newCategory, setNewCategory] = useState("เครื่องครัว & โฮมคาเฟ่");
  const [newLink, setNewLink] = useState("");
  const [newBenefitsText, setNewBenefitsText] = useState("");

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.v2.products.list();
      if (res?.products) {
        setProducts(res.products);
      }
    } catch (err: any) {
      onNotify(`โหลดแคตตาล็อกสินค้าไม่สำเร็จ: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const categories = [
    "all",
    "เครื่องครัว & โฮมคาเฟ่",
    "ของใช้ในบ้าน & คอนโด",
    "บิวตี้ & สกินแคร์กู้ผิว",
    "อุปกรณ์ถ่ายคลิป AI",
  ];

  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.product_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.brand.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesMkt =
      selectedMarketplace === "all" || p.marketplace === selectedMarketplace;
    const matchesCat =
      selectedCategory === "all" || p.category === selectedCategory;
    return matchesSearch && matchesMkt && matchesCat;
  });

  const avgCommission =
    products.length > 0
      ? (
          products.reduce((sum, p) => sum + (p.commission_rate_num || 0), 0) /
          products.length
        ).toFixed(1)
      : "0.0";

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      onNotify("กรุณากรอกชื่อสินค้า");
      return;
    }
    setIsSaving(true);
    try {
      const benefits = newBenefitsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiClient.v2.products.create({
        product_name: newName.trim(),
        brand: newBrand.trim() || "Partner Brand",
        marketplace: newMarketplace,
        price: `฿${Number(newPrice.replace(/[^0-9.]/g, "") || 990).toLocaleString()}`,
        commission_rate_num: Number(newRate) || 15,
        category: newCategory,
        product_link: newLink.trim() || undefined,
        key_benefits: benefits.length > 0 ? benefits : undefined,
      });
      if (res?.product) {
        setProducts((prev) => [res.product, ...prev]);
        setAddModalOpen(false);
        setNewName("");
        setNewBrand("");
        setNewLink("");
        setNewBenefitsText("");
        onNotify(`เพิ่มสินค้า "${res.product.product_name}" ลงฐานข้อมูลเรียบร้อยแล้ว`);
      }
    } catch (err: any) {
      onNotify(`เพิ่มสินค้าไม่สำเร็จ: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteProduct = async (product: ProductItem) => {
    try {
      await apiClient.v2.products.delete(product.id);
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      onNotify(`ลบสินค้า "${product.product_name}" ออกจากแคตตาล็อกแล้ว`);
    } catch (err: any) {
      onNotify(`ลบสินค้าไม่สำเร็จ: ${err.message}`);
    }
  };

  const handleSendToVideoStudio = (product: ProductItem) => {
    onNavigateTo("pipeline", {
      productLink: product.product_link,
      productName: product.product_name,
      marketplace: product.marketplace,
    });
    onNotify(`ส่งสินค้า "${product.product_name}" เข้าสู่ AI Video Studio เรียบร้อย`);
  };

  const handleSendToContentStudio = (product: ProductItem) => {
    onNavigateTo("ai_content_studio", {
      productName: product.product_name,
      marketplace: product.marketplace,
      sellingPoints: product.key_benefits.join(", "),
      brand: product.brand,
    });
    onNotify(`ส่งสินค้า "${product.product_name}" เข้าสู่ AI Content Studio เรียบร้อย`);
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-6 rounded-2xl bg-[#11121A] border border-zinc-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-1">
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>PRODUCT CATALOG & AFFILIATE COMMISSION MATRIX</span>
          </div>
          <h1 className="text-2xl font-black text-white">
            จัดการแคตตาล็อกสินค้า & ลิงก์ Affiliate ({products.length} รายการ)
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            คัดเลือก เพิ่ม หรือสร้างลิงก์ Sub-ID สำหรับ Shopee และ Lazada พร้อมส่งต่อเข้า AI Content & Video Studio
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-xs text-zinc-400">อัตราคอมมิชชันเฉลี่ย</div>
            <div className="text-xl font-black text-emerald-400 font-mono">{avgCommission}%</div>
          </div>
          <button
            onClick={() => setAddModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-cyan-500/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>เพิ่มสินค้าใหม่</span>
          </button>
        </div>
      </div>

      {demoProductCount > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-xs text-amber-200">
          มี {demoProductCount} สินค้าข้อมูลตัวอย่าง ราคา คอมมิชชัน ยอดขาย และ Conversion ของรายการเหล่านี้ไม่ใช่ข้อมูลยืนยันจาก Marketplace
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-zinc-900/80 border border-zinc-800">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อสินค้า แบรนด์ หรือคีย์เวิร์ด..."
              className="w-full text-xs pl-9 pr-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-white placeholder-zinc-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          {/* Marketplace Filter */}
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs">
            <button
              onClick={() => setSelectedMarketplace("all")}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                selectedMarketplace === "all" ? "bg-cyan-400 text-black" : "text-zinc-400 hover:text-white"
              }`}
            >
              ทุกตลาด
            </button>
            <button
              onClick={() => setSelectedMarketplace("shopee")}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                selectedMarketplace === "shopee" ? "bg-cyan-400 text-black" : "text-zinc-400 hover:text-white"
              }`}
            >
              Shopee
            </button>
            <button
              onClick={() => setSelectedMarketplace("lazada")}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                selectedMarketplace === "lazada" ? "bg-cyan-400 text-black" : "text-zinc-400 hover:text-white"
              }`}
            >
              Lazada
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1 text-xs">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? "bg-zinc-700 text-white font-bold"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {cat === "all" ? "ทุกหมวดหมู่" : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="p-12 text-center text-xs text-zinc-400 flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
          <span>กำลังโหลดข้อมูลสินค้าจากเซิร์ฟเวอร์...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredProducts.map((product) => (
            <div
              key={product.id}
              className="group rounded-2xl bg-[#11121A] border border-zinc-800 hover:border-cyan-500/50 p-4 flex flex-col justify-between transition-all duration-300 shadow-lg"
            >
              <div>
                {/* Image & Marketplace Tag */}
                <div className="relative aspect-square rounded-xl overflow-hidden bg-zinc-900 mb-3 border border-zinc-800">
                  <img
                    src={product.image_url}
                    alt={product.product_name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute top-2 left-2 flex items-center gap-1">
                    <span className="text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded bg-black/80 backdrop-blur-md text-white border border-white/10">
                      {product.marketplace}
                    </span>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500 text-black">
                      +{product.commission_rate}
                    </span>
                    {product.record_source === "demo_seed" && <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-300 text-black">ข้อมูลตัวอย่าง</span>}
                  </div>
                  <button
                    onClick={() => handleDeleteProduct(product)}
                    title="ลบสินค้า"
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/75 text-zinc-400 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Title & Brand */}
                <div className="text-[11px] text-zinc-400 font-mono">{product.brand}</div>
                <h3 className="text-sm font-bold text-white line-clamp-2 mt-0.5 group-hover:text-cyan-300 transition-colors">
                  {product.product_name}
                </h3>

                {/* Price & Commission Calculation */}
                <div className="mt-3 p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800/80 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-zinc-400">ราคาขาย:</span>
                    <div className="text-right">
                      <span className="text-sm font-extrabold text-white font-mono">{product.record_source === "demo_seed" ? `ตัวอย่าง ${product.price}` : product.price}</span>
                      {product.original_price && (
                        <span className="text-[10px] text-zinc-500 line-through ml-1.5 font-mono">
                          {product.original_price}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-zinc-800 text-[11px]">
                    <span className="text-emerald-400 font-medium">คอมมิชชันต่อชิ้น:</span>
                    <span className="font-mono font-bold text-emerald-400">
                      {product.record_source === "demo_seed" ? "ตัวอย่าง " : "~"}฿{Number(product.estimated_commission_thb).toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Conversion Stats */}
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-zinc-400 font-mono">
                  <span>{product.record_source === "demo_seed" ? "ยอดขายตัวอย่าง " : "ขายแล้ว "}{product.sold_count}</span>
                  <span className="text-cyan-400 font-semibold">{product.record_source === "demo_seed" ? "CVR ตัวอย่าง " : "CVR "}{product.conversion_rate_percent}%</span>
                </div>
              </div>

              {/* Actions Bar */}
              <div className="mt-4 pt-3 border-t border-zinc-800 space-y-2">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => setActiveProductForLink(product)}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>ลิงก์ Sub-ID</span>
                  </button>
                  <button
                    onClick={() => setSelectedProductDetails(product)}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-purple-400" />
                    <span>ดูรายละเอียด</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => handleSendToContentStudio(product)}
                    className="px-2.5 py-2 rounded-xl bg-purple-600/90 hover:bg-purple-500 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>เขียนสคริปต์</span>
                  </button>
                  <button
                    onClick={() => handleSendToVideoStudio(product)}
                    className="px-2.5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold transition-colors flex items-center justify-center gap-1 shadow-md shadow-cyan-500/10 cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>สร้างคลิป 9:16</span>
                  </button>
                </div>

                <button
                  onClick={() => {
                    if (onAddToCart) onAddToCart(product);
                    else onNotify(`เพิ่ม ${product.product_name} ลงตะกร้าแล้ว`);
                  }}
                  className="w-full px-2.5 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-400 hover:to-amber-500 text-white text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>เพิ่มลงตะกร้าสินค้า (Cart)</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Product Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateProduct}
            className="bg-[#12131C] border border-cyan-500/30 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between pb-3 border-b border-zinc-800">
              <h3 className="text-base font-bold text-white">เพิ่มสินค้า Affiliate ใหม่ลงแคตตาล็อก</h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="text-zinc-500 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-zinc-300 font-medium">ชื่อสินค้า *</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="เช่น เครื่องดูดฝุ่นไร้สายพลังสูง..."
                  className="w-full mt-1 p-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-zinc-300 font-medium">แบรนด์ / ร้านค้า</label>
                  <input
                    type="text"
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                    placeholder="เช่น Dyson / Xiaomi"
                    className="w-full mt-1 p-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white"
                  />
                </div>
                <div>
                  <label className="text-zinc-300 font-medium">ตลาด (Marketplace)</label>
                  <select
                    value={newMarketplace}
                    onChange={(e) => setNewMarketplace(e.target.value as MarketplaceType)}
                    className="w-full mt-1 p-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white"
                  >
                    <option value="shopee">Shopee</option>
                    <option value="lazada">Lazada</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-zinc-300 font-medium">ราคาขาย (THB)</label>
                  <input
                    type="number"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-zinc-300 font-medium">คอมมิชชัน (%)</label>
                  <input
                    type="number"
                    value={newRate}
                    onChange={(e) => setNewRate(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-zinc-300 font-medium">หมวดหมู่</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white"
                  >
                    {categories.filter((c) => c !== "all").map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-zinc-300 font-medium">ลิงก์สินค้า (Product URL)</label>
                <input
                  type="url"
                  value={newLink}
                  onChange={(e) => setNewLink(e.target.value)}
                  placeholder="https://shopee.co.th/..."
                  className="w-full mt-1 p-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-mono"
                />
              </div>

              <div>
                <label className="text-zinc-300 font-medium">จุดเด่นสินค้า (1 ข้อต่อบรรทัด)</label>
                <textarea
                  rows={2}
                  value={newBenefitsText}
                  onChange={(e) => setNewBenefitsText(e.target.value)}
                  placeholder="น้ำหนักเบาใช้งานง่าย&#10;ประหยัดไฟรับประกัน 1 ปี"
                  className="w-full mt-1 p-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold cursor-pointer"
              >
                {isSaving ? "กำลังบันทึก..." : "บันทึกสินค้าใหม่"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Sub-ID Affiliate Link Modal */}
      <AffiliateLinkModal
        product={activeProductForLink}
        onClose={() => setActiveProductForLink(null)}
        onNotify={onNotify}
      />

      {/* Product Details Full Modal */}
      {selectedProductDetails && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#12131C] border border-zinc-800 rounded-2xl w-full max-w-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between pb-3 border-b border-zinc-800">
              <div>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/30">
                  {selectedProductDetails.category}
                </span>
                <h3 className="text-lg font-bold text-white mt-1">
                  {selectedProductDetails.product_name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedProductDetails(null)}
                className="text-zinc-500 hover:text-white p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <h4 className="font-semibold text-zinc-300">จุดเด่นสำคัญของสินค้า (Key Selling Points):</h4>
                <ul className="mt-1 space-y-1 text-zinc-400 list-disc list-inside">
                  {selectedProductDetails.key_benefits.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>

              <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5">
                <div className="flex justify-between text-zinc-400">
                  <span>กลุ่มเป้าหมาย (Target Audience):</span>
                  <span className="text-white font-medium">{selectedProductDetails.target_audience}</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>มุมวิดีโอที่ทำยอดขายสูงสุด (Top Hook Angle):</span>
                  <span className="text-cyan-300 font-medium">{selectedProductDetails.top_video_angle}</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>สถิติยอดดูสะสม:</span>
                  <span className="text-white font-mono">{selectedProductDetails.historical_views.toLocaleString()} วิว</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-800">
              <button
                onClick={() => setSelectedProductDetails(null)}
                className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                ปิด
              </button>
              <button
                onClick={() => {
                  const p = selectedProductDetails;
                  setSelectedProductDetails(null);
                  handleSendToContentStudio(p);
                }}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>เขียนสคริปต์/แคปชัน AI</span>
              </button>
              <button
                onClick={() => {
                  const p = selectedProductDetails;
                  setSelectedProductDetails(null);
                  handleSendToVideoStudio(p);
                }}
                className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Video className="w-3.5 h-3.5" />
                <span>ผลิตวิดีโอ 9:16 ทันที</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

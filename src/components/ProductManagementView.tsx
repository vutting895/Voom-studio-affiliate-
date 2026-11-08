import React, { useState } from "react";
import {
  ShoppingBag,
  Search,
  Filter,
  Link2,
  Sparkles,
  ExternalLink,
  TrendingUp,
  Percent,
  CheckCircle2,
  Eye,
  Plus,
  ArrowRight,
  Video,
  Layers,
  ChevronRight,
  QrCode,
  Tag,
} from "lucide-react";
import { ProductItem, MarketplaceType } from "../types";
import { AffiliateLinkModal } from "./AffiliateLinkModal";

interface ProductManagementViewProps {
  onNavigateTo: (view: string, payload?: any) => void;
  onNotify: (msg: string) => void;
}

const INITIAL_PRODUCTS: ProductItem[] = [
  {
    id: "prod_shopee_brass_pot",
    product_name: "หม้อทองเหลืองแท้ตีมือ 2 หู สำหรับต้มและแกงไทยโบราณ",
    marketplace: "shopee",
    brand: "Siam Brass Craft",
    price: "฿1,990",
    original_price: "฿2,450",
    category: "เครื่องครัว & โฮมคาเฟ่",
    commission_rate: "15%",
    commission_rate_num: 15,
    estimated_commission_thb: 298.5,
    rating: 4.9,
    sold_count: "1,240 ชิ้น",
    product_link: "https://shopee.co.th/brass-artisan-pot-thai-kitchen-i.284910.99412",
    image_url: "/src/assets/images/tiktok_creator_showcase_1793450028275.jpg",
    key_benefits: [
      "กระจายความร้อนสม่ำเสมอ ร้อนไว ประหยัดไฟ",
      "งานตีมือช่างไทยแท้ หนาพิเศษ ทนทานนานนับสิบปี",
      "ทำอาหารคาวและขนมไทยได้หอมอร่อย ไม่ติดก้นหม้อ",
    ],
    target_audience: "คนรักการทำอาหารไทย คาเฟ่ขนมไทย และแม่บ้านยุคใหม่",
    top_video_angle: "Cost-per-Use เทียบความคุ้มค่าใช้งานได้นาน 10 ปี",
    historical_views: 142000,
    conversion_rate_percent: 7.8,
    stock_status: "in_stock",
  },
  {
    id: "prod_lazada_ergo_chair",
    product_name: "เก้าอี้สุขภาพ Ergonomic รองรับสรีระ ปรับเอน 135 องศา ตาข่ายระบายอากาศ",
    marketplace: "lazada",
    brand: "ErgoWork Thailand",
    price: "฿3,490",
    original_price: "฿4,990",
    category: "ของใช้ในบ้าน & คอนโด",
    commission_rate: "18%",
    commission_rate_num: 18,
    estimated_commission_thb: 628.2,
    rating: 4.85,
    sold_count: "840 ชิ้น",
    product_link: "https://www.lazada.co.th/products/ergonomic-mesh-chair-pro-i4910283.html",
    image_url: "/src/assets/images/tiktok_creator_showcase_1793450028275.jpg",
    key_benefits: [
      "Lumbar Support ปรับระดับดันหลังส่วนล่าง ลดปวดเอว",
      "ผ้าตาข่าย Korean Mesh ระบายอากาศ นั่งนานไม่ร้อน",
      "ที่วางแขน 3D และที่พักเท้าพับเก็บได้ในตัว",
    ],
    target_audience: "ชาวออฟฟิศ Work From Home สายเขียนโค้ด และเกมเมอร์",
    top_video_angle: "แก้ปัญหาปวดหลังออฟฟิศซินโดรมตรงจุด",
    historical_views: 98400,
    conversion_rate_percent: 6.5,
    stock_status: "in_stock",
  },
  {
    id: "prod_shopee_collagen_tripeptide",
    product_name: "คอลลาเจนไตรเปปไทด์เข้มข้น ผสมวิตามินซี บำรุงผิวและข้อต่อ",
    marketplace: "shopee",
    brand: "Nova Glow Pure",
    price: "฿790",
    original_price: "฿1,190",
    category: "บิวตี้ & สกินแคร์กู้ผิว",
    commission_rate: "22%",
    commission_rate_num: 22,
    estimated_commission_thb: 173.8,
    rating: 4.95,
    sold_count: "3,400 ชิ้น",
    product_link: "https://shopee.co.th/nova-collagen-pure-tripeptide",
    image_url: "/src/assets/images/tiktok_creator_showcase_1793450028275.jpg",
    key_benefits: [
      "โมเลกุลเล็ก ดูดซึมไวกว่าคอลลาเจนทั่วไป 3 เท่า",
      "มีวิตามินซีธรรมชาติและซิงค์ เสริมสร้างคอลลาเจนใต้ผิว",
      "ชงง่าย ไม่คาว กลิ่นผลไม้ธรรมชาติ 0% น้ำตาล",
    ],
    target_audience: "วัยทำงาน 25-45 ปี ดูแลผิวพรรณ ข้อต่อ และผมเล็บ",
    top_video_angle: "ทดสอบการละลายน้ำและดื่มจริงไม่มีกลิ่นคาว",
    historical_views: 215000,
    conversion_rate_percent: 9.2,
    stock_status: "in_stock",
  },
  {
    id: "prod_tiktok_wireless_mic",
    product_name: "ไมค์ไร้สายคู่ระบบตัดเสียงรบกวน AI พร้อมกล่องชาร์จ สำหรับถ่ายคลิป",
    marketplace: "shopee",
    brand: "SoundSync Pro",
    price: "฿1,290",
    original_price: "฿1,890",
    category: "อุปกรณ์ถ่ายคลิป AI",
    commission_rate: "20%",
    commission_rate_num: 20,
    estimated_commission_thb: 258.0,
    rating: 4.88,
    sold_count: "2,150 ชิ้น",
    product_link: "https://shopee.co.th/soundsync-pro-wireless-mic",
    image_url: "/src/assets/images/tiktok_creator_showcase_1793450028275.jpg",
    key_benefits: [
      "AI Noise Cancellation กรองเสียงลมและเสียงรอบข้างชัดเจน",
      "เชื่อมต่อได้ทั้ง iPhone (Lightning/Type-C) และ Android",
      "แบตเตอรี่ในตัวใช้งานต่อเนื่อง 8 ชั่วโมง กล่องชาร์จชาร์จซ้ำได้ 3 รอบ",
    ],
    target_audience: "ครีเอเตอร์ TikTok, สายรีวิวของ, และพ่อค้าแม่ค้าไลฟ์สด",
    top_video_angle: "เปรียบเทียบเสียงเปิดพัดลมจ่อไมค์ก่อนและหลังเปิดโหมด AI",
    historical_views: 180000,
    conversion_rate_percent: 8.4,
    stock_status: "in_stock",
  },
];

export const ProductManagementView: React.FC<ProductManagementViewProps> = ({
  onNavigateTo,
  onNotify,
}) => {
  const [products] = useState<ProductItem[]>(INITIAL_PRODUCTS);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMarketplace, setSelectedMarketplace] = useState<string>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [activeProductForLink, setActiveProductForLink] = useState<ProductItem | null>(null);
  const [selectedProductDetails, setSelectedProductDetails] = useState<ProductItem | null>(null);

  const categories = ["all", "เครื่องครัว & โฮมคาเฟ่", "ของใช้ในบ้าน & คอนโด", "บิวตี้ & สกินแคร์กู้ผิว", "อุปกรณ์ถ่ายคลิป AI"];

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

  const handleSendToVideoStudio = (product: ProductItem) => {
    onNavigateTo("pipeline", { productLink: product.product_link, productName: product.product_name });
    onNotify(`ส่งสินค้า "${product.product_name}" เข้าสู่ AI Video Studio เรียบร้อย`);
  };

  const handleSendToContentStudio = (product: ProductItem) => {
    onNavigateTo("ai_suite", { productName: product.product_name, brand: product.brand });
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
            จัดการแคตตาล็อกสินค้า & ลิงก์ Affiliate
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            คัดเลือกสินค้าติดเทรนด์จาก Shopee และ Lazada พร้อมข้อมูลคอมมิชชันและส่งไปสร้างคอนเทนต์ทันที
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-xs text-zinc-400">อัตราคอมมิชชันเฉลี่ย</div>
            <div className="text-xl font-black text-emerald-400 font-mono">18.7%</div>
          </div>
        </div>
      </div>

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
              className={`px-2.5 py-1 rounded-md font-semibold ${
                selectedMarketplace === "all" ? "bg-cyan-400 text-black" : "text-zinc-400 hover:text-white"
              }`}
            >
              ทุกตลาด
            </button>
            <button
              onClick={() => setSelectedMarketplace("shopee")}
              className={`px-2.5 py-1 rounded-md font-semibold ${
                selectedMarketplace === "shopee" ? "bg-cyan-400 text-black" : "text-zinc-400 hover:text-white"
              }`}
            >
              Shopee
            </button>
            <button
              onClick={() => setSelectedMarketplace("lazada")}
              className={`px-2.5 py-1 rounded-md font-semibold ${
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
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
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
                </div>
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
                    <span className="text-sm font-extrabold text-white font-mono">{product.price}</span>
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
                    ~฿{product.estimated_commission_thb.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Conversion Stats */}
              <div className="mt-2.5 flex items-center justify-between text-[11px] text-zinc-400 font-mono">
                <span>ขายแล้ว {product.sold_count}</span>
                <span className="text-cyan-400 font-semibold">CVR {product.conversion_rate_percent}%</span>
              </div>
            </div>

            {/* Actions Bar */}
            <div className="mt-4 pt-3 border-t border-zinc-800 space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setActiveProductForLink(product)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-1 transition-colors"
                >
                  <Link2 className="w-3.5 h-3.5 text-cyan-400" />
                  <span>ลิงก์ Sub-ID</span>
                </button>
                <button
                  onClick={() => setSelectedProductDetails(product)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-1 transition-colors"
                >
                  <Eye className="w-3.5 h-3.5 text-purple-400" />
                  <span>ดูรายละเอียด</span>
                </button>
              </div>

              <button
                onClick={() => handleSendToVideoStudio(product)}
                className="w-full px-3 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-md shadow-cyan-500/10 cursor-pointer"
              >
                <Video className="w-3.5 h-3.5" />
                <span>ผลิตวิดีโอ 9:16 ด้วย AI</span>
              </button>
            </div>
          </div>
        ))}
      </div>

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
                className="text-zinc-500 hover:text-white p-1"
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
                className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white"
              >
                ปิด
              </button>
              <button
                onClick={() => {
                  const p = selectedProductDetails;
                  setSelectedProductDetails(null);
                  handleSendToContentStudio(p);
                }}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1.5"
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
                className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold flex items-center gap-1.5"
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

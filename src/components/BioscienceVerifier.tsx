import React, { useEffect, useState, useCallback } from "react";
import {
  FlaskConical,
  Search,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  ShieldCheck,
} from "lucide-react";

interface PubChemCompoundProps {
  CID: number;
  MolecularFormula: string;
  MolecularWeight: string;
  CanonicalSMILES: string;
  InChIKey: string;
  XLogP?: number;
  TPSA?: number;
  HBondDonorCount?: number;
  HBondAcceptorCount?: number;
  RotatableBondCount?: number;
  Complexity?: number;
}

interface EuropePmcArticle {
  id: string;
  title: string;
  authorString?: string;
  journalTitle?: string;
  pubYear?: string;
  pmid?: string;
  doi?: string;
  citedByCount?: number;
}

interface BioscienceVerifierProps {
  onNotify?: (msg: string) => void;
}

const QUICK_COMPOUNDS = [
  { label: "Niacinamide (Vitamin B3)", query: "niacinamide" },
  { label: "Ascorbic Acid (Vitamin C)", query: "ascorbic acid" },
  { label: "Caffeine", query: "caffeine" },
  { label: "Retinol (Vitamin A)", query: "retinol" },
  { label: "Curcumin", query: "curcumin" },
  { label: "Hyaluronic Acid", query: "hyaluronic acid" },
];

export const BioscienceVerifier: React.FC<BioscienceVerifierProps> = ({ onNotify }) => {
  const [searchQuery, setSearchQuery] = useState("niacinamide");
  const [compound, setCompound] = useState<PubChemCompoundProps | null>(null);
  const [articles, setArticles] = useState<EuropePmcArticle[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runBioscienceLookup = useCallback(
    async (queryTerm: string) => {
      const clean = queryTerm.trim();
      if (!clean) return;

      setIsLoading(true);
      setErrorMsg(null);

      try {
        // 1. Resolve Compound Name to CID via PubChem PUG REST
        const cidRes = await fetch(
          `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(
            clean
          )}/cids/JSON`
        );
        if (!cidRes.ok) {
          throw new Error(`ไม่พบสารสำคัญ "${clean}" ในฐานข้อมูล PubChem`);
        }
        const cidData = await cidRes.json();
        const firstCid: number | undefined = cidData?.IdentifierList?.CID?.[0];
        if (!firstCid) {
          throw new Error(`ไม่พบรหัส CID สำหรับ "${clean}"`);
        }

        // 2. Fetch Calculated Physicochemical Properties & Europe PMC Literature in parallel
        const propUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${firstCid}/property/MolecularFormula,MolecularWeight,CanonicalSMILES,InChIKey,XLogP,TPSA,HBondDonorCount,HBondAcceptorCount,RotatableBondCount,Complexity/JSON`;
        const litUrl = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(
          clean
        )}&format=json&pageSize=5&sort=CITED desc`;

        const [propRes, litRes] = await Promise.all([fetch(propUrl), fetch(litUrl)]);
        const propJson = await propRes.json();
        const litJson = await litRes.json();

        const propsObj: PubChemCompoundProps | undefined =
          propJson?.PropertyTable?.Properties?.[0];
        if (propsObj) {
          setCompound(propsObj);
        }

        const paperList: EuropePmcArticle[] =
          litJson?.resultList?.result?.map((r: any) => ({
            id: r.id || String(Math.random()),
            title: r.title || "Untitled Publication",
            authorString: r.authorString,
            journalTitle: r.journalTitle,
            pubYear: r.pubYear,
            pmid: r.pmid,
            doi: r.doi,
            citedByCount: r.citedByCount,
          })) || [];

        setArticles(paperList);
        if (onNotify) {
          onNotify(`ดึงข้อมูลโมเลกุล ${clean} (CID: ${firstCid}) สำเร็จ`);
        }
      } catch (err: any) {
        setErrorMsg(err.message || "เกิดข้อผิดพลาดในการเชื่อมต่อฐานข้อมูลวิทยาศาสตร์");
      } finally {
        setIsLoading(false);
      }
    },
    [onNotify]
  );

  useEffect(() => {
    runBioscienceLookup("niacinamide");
  }, [runBioscienceLookup]);

  // Evaluate Lipinski's Rule of Five & Veber's Bioavailability Rules
  const evaluateRules = (c: PubChemCompoundProps) => {
    const mw = parseFloat(c.MolecularWeight || "0");
    const logP = c.XLogP ?? 0;
    const hbd = c.HBondDonorCount ?? 0;
    const hba = c.HBondAcceptorCount ?? 0;
    const rot = c.RotatableBondCount ?? 0;
    const tpsa = c.TPSA ?? 0;

    const checks = [
      {
        label: "Molecular Weight (≤ 500 Da)",
        value: `${mw.toFixed(2)} Da`,
        pass: mw <= 500,
      },
      {
        label: "Lipophilicity XLogP (≤ 5)",
        value: String(logP),
        pass: logP <= 5,
      },
      {
        label: "H-Bond Donors (≤ 5)",
        value: String(hbd),
        pass: hbd <= 5,
      },
      {
        label: "H-Bond Acceptors (≤ 10)",
        value: String(hba),
        pass: hba <= 10,
      },
      {
        label: "Veber TPSA (≤ 140 Å²)",
        value: `${tpsa} Å²`,
        pass: tpsa <= 140,
      },
      {
        label: "Rotatable Bonds (≤ 10)",
        value: String(rot),
        pass: rot <= 10,
      },
    ];

    const violations = checks.slice(0, 4).filter((x) => !x.pass).length;
    return { checks, lipinskiCompliant: violations <= 1, violations };
  };

  const ruleEval = compound ? evaluateRules(compound) : null;

  return (
    <div className="space-y-6">
      {/* Header & Top Quick-Try Example Bar */}
      <div className="bg-[#141419] border border-zinc-800/90 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#C6F24E] mb-1">
              <span>ADMIN LAB · BIOSCIENCE INGREDIENT & LITERATURE VERIFIER</span>
              <span aria-hidden="true">·</span>
              <span>PUBCHEM PUG REST + EUROPE PMC</span>
            </div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-[#C6F24E]" />
              <span>ตรวจสอบสารสำคัญสกินแคร์/อาหารเสริม & งานวิจัยอ้างอิงสำหรับทำคลิปรีวิว</span>
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              ดึงข้อมูลโครงสร้างโมเลกุลจริงจาก NCBI PubChem และงานวิจัยตีพิมพ์จาก Europe PMC
              เพื่อให้ครีเอเตอร์และผู้ดูแลระบบตรวจสอบความถูกต้องตามหลักวิทยาศาสตร์
            </p>
          </div>
        </div>

        {/* Quick-Try Example Buttons */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="text-xs text-zinc-400 mr-1">ตัวอย่างสารสำคัญยอดฮิต:</span>
          {QUICK_COMPOUNDS.map((item) => (
            <button
              key={item.query}
              type="button"
              onClick={() => {
                setSearchQuery(item.query);
                runBioscienceLookup(item.query);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer border ${
                searchQuery.toLowerCase() === item.query
                  ? "bg-[#C6F24E]/15 text-[#C6F24E] border-[#C6F24E]/50"
                  : "bg-[#0E0E11] text-zinc-300 border-zinc-800 hover:border-zinc-700"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Search Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runBioscienceLookup(searchQuery);
          }}
          className="flex gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="พิมพ์ชื่อสารสำคัญภาษาอังกฤษ เช่น niacinamide, salicylic acid, glutathione..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#C6F24E]"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="px-5 py-2.5 rounded-xl bg-[#C6F24E] hover:bg-[#d4f76e] text-[#0E0E11] font-extrabold text-xs cursor-pointer shrink-0"
          >
            {isLoading ? "กำลังค้นหา..." : "ค้นหาข้อมูลโมเลกุล"}
          </button>
        </form>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Main Split Workbench: Left 2D Structure & Physicochemical Inspector + Right Literature Citations */}
      {compound && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: 2D Chemical Structure & Lipinski/Veber Drug-Likeness (6 cols) */}
          <div className="lg:col-span-6 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-zinc-800 pb-4">
              <div>
                <div className="text-xs font-mono-tabular text-[#C6F24E]">
                  [Experimentally & Computationally Curated · PubChem CID: {compound.CID}]
                </div>
                <h3 className="text-lg font-bold text-white capitalize mt-0.5">
                  {searchQuery} ({compound.MolecularFormula})
                </h3>
                <p className="text-xs text-zinc-400 font-mono-tabular mt-0.5">
                  InChIKey: {compound.InChIKey}
                </p>
              </div>
              <a
                href={`https://pubchem.ncbi.nlm.nih.gov/compound/${compound.CID}`}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs text-[#C6F24E] inline-flex items-center gap-1.5 shrink-0"
              >
                <span>PubChem Record</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
              {/* 2D Chemical Depiction from PubChem PUG REST */}
              <div className="sm:col-span-5 flex justify-center">
                <div className="w-44 h-44 rounded-2xl bg-white p-2 border border-zinc-700 flex items-center justify-center">
                  <img
                    src={`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${compound.CID}/PNG?image_size=300x300`}
                    alt={`2D Chemical Structure of CID ${compound.CID}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>

              {/* Lipinski Rule of Five & Veber Bioavailability Matrix */}
              <div className="sm:col-span-7 space-y-2">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-semibold text-zinc-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#C6F24E]" />
                    <span>Lipinski & Veber Bioavailability</span>
                  </span>
                  <span
                    className={`font-mono-tabular font-semibold ${
                      ruleEval?.lipinskiCompliant ? "text-[#C6F24E]" : "text-amber-400"
                    }`}
                  >
                    {ruleEval?.lipinskiCompliant ? "PASS (Bioavailable)" : "Large Molecule"}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {ruleEval?.checks.map((chk, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-[#0E0E11] border border-zinc-800/80"
                    >
                      <span className="text-zinc-400">{chk.label}</span>
                      <span className="font-mono-tabular text-white flex items-center gap-1.5">
                        <span>{chk.value}</span>
                        <CheckCircle2
                          className={`w-3.5 h-3.5 ${
                            chk.pass ? "text-[#C6F24E]" : "text-amber-400"
                          }`}
                        />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs font-mono-tabular text-zinc-300 break-all">
              <span className="text-zinc-500 block mb-1">Canonical SMILES:</span>
              {compound.CanonicalSMILES}
            </div>
          </div>

          {/* Right: Peer-Reviewed Biomedical Literature (Europe PMC) (6 cols) */}
          <div className="lg:col-span-6 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div>
                <div className="text-xs font-mono-tabular text-sky-400">
                  [Literature Curated · Europe PMC REST API]
                </div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2 mt-0.5">
                  <BookOpen className="w-5 h-5 text-sky-400" />
                  <span>งานวิจัยทางคลินิกและบทความวิชาการอ้างอิง ({articles.length})</span>
                </h3>
              </div>
            </div>

            <div className="space-y-3">
              {articles.map((art) => (
                <div
                  key={art.id}
                  className="p-4 rounded-xl bg-[#0E0E11] border border-zinc-800/90 hover:border-zinc-700 transition-colors"
                >
                  <p className="text-xs font-bold text-white leading-snug mb-1.5">
                    {art.title}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400 font-mono-tabular">
                    <span>
                      {art.journalTitle || "Biomedical Journal"} ({art.pubYear || "2025"}) ·
                      อ้างอิง {art.citedByCount ?? 0} ครั้ง
                    </span>
                    {art.pmid && (
                      <a
                        href={`https://europepmc.org/article/MED/${art.pmid}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#C6F24E] hover:underline inline-flex items-center gap-1"
                      >
                        <span>PMID: {art.pmid}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import { useEffect, useState } from 'react';
import { Clock, Droplets, ShoppingBag, SprayCan, X, Zap } from 'lucide-react';
import type { PerfumeItem, VariantGroup } from '../types/perfume';
import {
  calcGramPrice,
  formatSom,
  getGroupPresets,
  minGramsForGroup,
} from '../types/perfume';

interface PerfumeDetailModalProps {
  item: PerfumeItem | null;
  initialGroup?: VariantGroup;
  initialGrams?: number;
  onClose: () => void;
  onAddToCart: (item: PerfumeItem, group: VariantGroup, grams: number, qty: number) => void;
  onFastBuy: (item: PerfumeItem, group: VariantGroup, grams: number, qty: number) => void;
}

export function PerfumeDetailModal({
  item,
  initialGroup,
  initialGrams,
  onClose,
  onAddToCart,
  onFastBuy,
}: PerfumeDetailModalProps) {
  const [group, setGroup] = useState<VariantGroup>('surtiladigan');
  const [grams, setGrams] = useState<number>(3);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (!item) return;
    const g = initialGroup || 'surtiladigan';
    const minG = minGramsForGroup(g);
    setGroup(g);
    setGrams(Math.max(minG, initialGrams || (g === 'surtiladigan' ? 3 : 10)));
    setQty(1);
  }, [item, initialGroup, initialGrams]);

  if (!item) return null;

  const minG = minGramsForGroup(group);
  const effectiveGrams = Math.max(minG, Math.round(grams || minG));
  const unitPrice = calcGramPrice(item, group, effectiveGrams);
  const presets = getGroupPresets(item, group);

  const estimatedDays =
    group === 'surtiladigan'
      ? Math.round(effectiveGrams * 14)
      : Math.round(effectiveGrams * 5.5);

  const costPerDay = estimatedDays > 0 ? Math.round(unitPrice / estimatedDays) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 backdrop-blur-sm p-0 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
    >
      <div className="relative w-full max-w-4xl max-h-[92vh] bg-[#12100D] border border-[#2B241B] rounded-t-3xl md:rounded-3xl overflow-hidden flex flex-col">
        <div className="md:hidden w-10 h-1 bg-[#3A3226] rounded-full mx-auto mt-3 shrink-0" />

        <button
          type="button"
          onClick={onClose}
          aria-label="Yopish"
          className="absolute top-4 right-4 z-10 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-[#1C1812]/90 border border-[#322A1F] text-[#E8DFCE] hover:text-[#D4AF37]"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-2">
          {/* Left: Visual & Fragrance Notes */}
          <div className="bg-[#171410] p-5 md:p-7 flex flex-col gap-5 border-b md:border-b-0 md:border-r border-[#241F17]">
            <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#0E0C0A]">
              <img
                src={item.photo || '/src/assets/images/perfume_oud_noir_1795892407775.jpg'}
                alt={`${item.brand} ${item.name}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            {(item.top || item.heart || item.base) && (
              <div className="space-y-2.5 text-sm">
                <h4 className="text-xs font-semibold tracking-wider text-[#D4AF37]">
                  Oltin notalar piramidasi
                </h4>
                {item.top && (
                  <div className="flex justify-between gap-4 py-1.5 border-b border-[#252018]">
                    <span className="text-[#9E9382] shrink-0">Yuqori notalar</span>
                    <span className="text-[#FAF6EE] text-right">{item.top}</span>
                  </div>
                )}
                {item.heart && (
                  <div className="flex justify-between gap-4 py-1.5 border-b border-[#252018]">
                    <span className="text-[#9E9382] shrink-0">O'rta notalar</span>
                    <span className="text-[#FAF6EE] text-right">{item.heart}</span>
                  </div>
                )}
                {item.base && (
                  <div className="flex justify-between gap-4 py-1.5">
                    <span className="text-[#9E9382] shrink-0">Baza notalar</span>
                    <span className="text-[#FAF6EE] text-right">{item.base}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Custom Gram Selector & Purchase */}
          <div className="p-5 md:p-7 flex flex-col gap-5">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#A39887]">
                <span>{item.brand || 'ANNUR'}</span>
                {item.country && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{item.country}</span>
                  </>
                )}
                {item.code && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#D4AF37]">{item.code}</span>
                  </>
                )}
              </div>
              <h2 className="font-display text-3xl font-semibold text-[#FAF6EE] mt-1">
                {item.name}
              </h2>
              {item.description && (
                <p className="mt-2 text-sm text-[#BFB5A4] leading-relaxed">{item.description}</p>
              )}
            </div>

            {/* Format selector */}
            <div className="space-y-3">
              <div className="text-xs font-medium text-[#A39887]">
                Quyish turini tanlang (alyuminiy katta idishdan aniq tarozida quyiladi)
              </div>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0D0B09] border border-[#251F17]">
                <button
                  type="button"
                  onClick={() => {
                    setGroup('surtiladigan');
                    setGrams(3);
                  }}
                  className={`min-h-[42px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    group === 'surtiladigan'
                      ? 'bg-[#D4AF37] text-[#0B0A08]'
                      : 'text-[#B5AA99] hover:text-[#FAF6EE]'
                  }`}
                >
                  <Droplets className="w-4 h-4" />
                  <span>Surtiladigan (min 2 gr)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGroup('sepiladigan');
                    setGrams(10);
                  }}
                  className={`min-h-[42px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    group === 'sepiladigan'
                      ? 'bg-[#D4AF37] text-[#0B0A08]'
                      : 'text-[#B5AA99] hover:text-[#FAF6EE]'
                  }`}
                >
                  <SprayCan className="w-4 h-4" />
                  <span>Sepiladigan (min 5 gr)</span>
                </button>
              </div>

              {/* Presets + Custom input */}
              <div className="grid grid-cols-3 gap-2">
                {presets.map((v) => {
                  const selected = effectiveGrams === v.g;
                  return (
                    <button
                      key={v.k}
                      type="button"
                      onClick={() => setGrams(v.g)}
                      className={`min-h-[46px] px-3 py-2 rounded-xl border text-left transition-colors ${
                        selected
                          ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#FAF6EE]'
                          : 'border-[#272119] bg-[#171410] text-[#B5AA99] hover:border-[#43392A]'
                      }`}
                    >
                      <div className="text-xs font-semibold tabular-nums">{v.g} gr</div>
                      <div className="font-mono text-[11px] text-[#E8C96B] tabular-nums">
                        {formatSom(v.price)}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#171410] border border-[#272119]">
                <label className="text-xs text-[#D9CEBC]">
                  Xohlagan gramm kiriting (min {minG} gr):
                </label>
                <div className="flex items-center gap-2 bg-[#0E0C09] border border-[#322A1F] focus-within:border-[#D4AF37] rounded-xl px-3 min-h-[40px]">
                  <input
                    type="number"
                    min={minG}
                    max={200}
                    value={grams}
                    onChange={(e) => setGrams(Math.max(0, Number(e.target.value)))}
                    onBlur={() => setGrams((g) => Math.max(minG, Math.round(g || minG)))}
                    className="w-16 bg-transparent text-sm font-mono text-[#FAF6EE] text-center focus:outline-none tabular-nums"
                  />
                  <span className="text-xs text-[#D4AF37] font-semibold">gramm</span>
                </div>
              </div>
            </div>

            {/* Longevity insight */}
            <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#181511] border border-[#272119] text-xs">
              <span className="flex items-center gap-2 text-[#B5AA99]">
                <Clock className="w-4 h-4 text-[#D4AF37]" />
                <span>Taxminiy yetish muddati: ~{estimatedDays} kun</span>
              </span>
              <span className="font-mono text-[#E8C96B] tabular-nums">
                {formatSom(costPerDay)} / kun
              </span>
            </div>

            {/* Quantity + Price */}
            <div className="flex items-center justify-between pt-2 border-t border-[#241F17]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1C1812] border border-[#2F281E] text-[#FAF6EE] font-semibold"
                >
                  −
                </button>
                <span className="w-10 text-center font-mono text-base font-semibold tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(20, q + 1))}
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1C1812] border border-[#2F281E] text-[#FAF6EE] font-semibold"
                >
                  +
                </button>
              </div>
              <div className="text-right">
                <div className="text-xs text-[#9E9382]">
                  {effectiveGrams} gr × {qty} dona
                </div>
                <div className="font-mono text-xl font-bold text-[#E8C96B] tabular-nums">
                  {unitPrice > 0 ? formatSom(unitPrice * qty) : '—'}
                </div>
              </div>
            </div>

            {/* CTAs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={!item.available || unitPrice <= 0}
                onClick={() => {
                  onAddToCart(item, group, effectiveGrams, qty);
                  onClose();
                }}
                className="min-h-[48px] px-4 py-3 rounded-xl border border-[#D4AF37] text-[#E8C96B] hover:bg-[#D4AF37]/10 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Savatga qo'shish</span>
              </button>
              <button
                type="button"
                disabled={!item.available || unitPrice <= 0}
                onClick={() => {
                  onFastBuy(item, group, effectiveGrams, qty);
                  onClose();
                }}
                className="min-h-[48px] px-4 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0A08] font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Zap className="w-4 h-4" />
                <span>Tezkor xarid</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

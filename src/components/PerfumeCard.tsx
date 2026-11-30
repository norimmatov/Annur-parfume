import { useState } from 'react';
import { Check, Droplets, ShoppingBag, Sparkles, SprayCan } from 'lucide-react';
import type { PerfumeItem, VariantGroup } from '../types/perfume';
import {
  calcGramPrice,
  formatSom,
  getGroupPresets,
  minGramsForGroup,
} from '../types/perfume';

interface PerfumeCardProps {
  item: PerfumeItem;
  onAddToCart: (item: PerfumeItem, group: VariantGroup, grams: number) => void;
  onOpenDetail: (item: PerfumeItem, initialGroup?: VariantGroup, initialGrams?: number) => void;
}

export function PerfumeCard({ item, onAddToCart, onOpenDetail }: PerfumeCardProps) {
  const [activeGroup, setActiveGroup] = useState<VariantGroup>('surtiladigan');
  const [grams, setGrams] = useState<number>(3);
  const [imgFailed, setImgFailed] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const minG = minGramsForGroup(activeGroup);
  const presets = getGroupPresets(item, activeGroup);
  const effectiveGrams = Math.max(minG, Math.round(grams || minG));
  const unitPrice = calcGramPrice(item, activeGroup, effectiveGrams);

  const handleGroupSwitch = (nextGroup: VariantGroup) => {
    setActiveGroup(nextGroup);
    setGrams(nextGroup === 'surtiladigan' ? 3 : 10);
  };

  const handleQuickAdd = () => {
    if (!item.available || unitPrice <= 0) return;
    onAddToCart(item, activeGroup, effectiveGrams);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article className="group flex flex-col bg-[#14120F] border border-[#28221A] rounded-2xl overflow-hidden transition-all duration-200 hover:border-[#D4AF37]/45">
      {/* Product Visual */}
      <button
        type="button"
        onClick={() => onOpenDetail(item, activeGroup, effectiveGrams)}
        className="relative aspect-[4/3] w-full bg-[#1A1713] overflow-hidden text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
      >
        {item.photo && !imgFailed ? (
          <img
            src={item.photo}
            alt={`${item.brand} ${item.name}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#1C1812] via-[#120F0C] to-[#0B0A08] p-4">
            <Sparkles className="w-8 h-8 text-[#D4AF37]/70 mb-2" />
            <span className="font-display text-xl text-[#D4AF37] text-center">
              {item.brand || 'ANNUR'}
            </span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#14120F]/90 via-transparent to-transparent pointer-events-none" />
        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-[#E8DFCE]/90">
          <span className="font-mono tracking-wide">{item.code || 'ANNUR'}</span>
          {!item.available ? (
            <span className="text-[#F87171] font-medium">Tugagan</span>
          ) : item.salesCount && item.salesCount > 20 ? (
            <span className="text-[#E8C96B] font-medium tabular-nums">
              {item.salesCount}× tanlangan
            </span>
          ) : null}
        </div>
      </button>

      {/* Card Body */}
      <div className="flex flex-col flex-1 p-4 sm:p-5 gap-3.5">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#A39887] truncate">
            <span>{item.brand || 'Annur Collection'}</span>
            {item.country && (
              <>
                <span aria-hidden="true">·</span>
                <span>{item.country}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="truncate">
              {item.category.replace(' atirlari', '').replace(' atirlar', '')}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpenDetail(item, activeGroup, effectiveGrams)}
            className="mt-1 text-left w-full focus:outline-none"
          >
            <h3 className="font-display text-2xl font-semibold text-[#FAF6EE] leading-snug group-hover:text-[#E5C158] transition-colors line-clamp-1">
              {item.name}
            </h3>
          </button>

          {(item.top || item.heart || item.base) && (
            <p className="mt-1 text-xs text-[#9E9382] line-clamp-1">
              {[item.top, item.heart, item.base].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>

        {/* Gram-Only Format Selector: Surtiladigan (min 2gr) / Sepiladigan (min 5gr) */}
        <div className="space-y-2.5 pt-1">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#0D0B09] border border-[#241F17] rounded-xl">
            <button
              type="button"
              onClick={() => handleGroupSwitch('surtiladigan')}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors flex items-center justify-center gap-1.5 ${
                activeGroup === 'surtiladigan'
                  ? 'bg-[#D4AF37] text-[#0B0A08] font-semibold'
                  : 'text-[#B5AA99] hover:text-[#FAF6EE]'
              }`}
            >
              <Droplets className="w-3.5 h-3.5 shrink-0" />
              <span>Surtiladigan</span>
            </button>
            <button
              type="button"
              onClick={() => handleGroupSwitch('sepiladigan')}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors flex items-center justify-center gap-1.5 ${
                activeGroup === 'sepiladigan'
                  ? 'bg-[#D4AF37] text-[#0B0A08] font-semibold'
                  : 'text-[#B5AA99] hover:text-[#FAF6EE]'
              }`}
            >
              <SprayCan className="w-3.5 h-3.5 shrink-0" />
              <span>Sepiladigan</span>
            </button>
          </div>

          {/* Preset Gram Buttons + Custom Gram Input */}
          <div className="flex items-center gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5 flex-1">
              {presets.map((v) => {
                const selected = effectiveGrams === v.g;
                return (
                  <button
                    key={v.k}
                    type="button"
                    onClick={() => setGrams(v.g)}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium tabular-nums whitespace-nowrap transition-colors border ${
                      selected
                        ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F4E29C]'
                        : 'border-[#2A241B] bg-[#181511] text-[#B5AA99] hover:border-[#4A3F2E] hover:text-[#FAF6EE]'
                    }`}
                  >
                    {v.g} gr
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1 bg-[#181511] border border-[#2F281E] focus-within:border-[#D4AF37] rounded-lg px-2 min-h-[36px] shrink-0">
              <input
                type="number"
                min={minG}
                max={200}
                value={grams}
                aria-label="Xohlagan gramm miqdori"
                onChange={(e) => setGrams(Math.max(0, Number(e.target.value)))}
                onBlur={() => setGrams((g) => Math.max(minG, Math.round(g || minG)))}
                className="w-11 bg-transparent text-xs font-mono text-[#FAF6EE] text-center focus:outline-none tabular-nums"
              />
              <span className="text-[11px] text-[#9E9382]">gr</span>
            </div>
          </div>

          <div className="text-[11px] text-[#8D8272]">
            Eng kam buyurtma: {minG} gr ({activeGroup === 'surtiladigan' ? 'moyli konsentrat' : 'sprey atomayzer'})
          </div>
        </div>

        {/* Price + Action Row */}
        <div className="mt-auto pt-3 border-t border-[#231E16] flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] text-[#9E9382]">
              {activeGroup === 'surtiladigan' ? 'Surtiladigan' : 'Sepiladigan'} · {effectiveGrams} gr
            </div>
            <div className="font-mono text-base font-semibold text-[#E8C96B] tabular-nums">
              {unitPrice > 0 ? formatSom(unitPrice) : 'Kelishiladi'}
            </div>
          </div>

          <button
            type="button"
            disabled={!item.available || unitPrice <= 0}
            onClick={handleQuickAdd}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-2 transition-all active:scale-[0.98] ${
              !item.available || unitPrice <= 0
                ? 'bg-[#221D17] text-[#6E6558] cursor-not-allowed'
                : justAdded
                ? 'bg-[#1F3A26] text-[#86EFAC] border border-[#2D5A38]'
                : 'bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0A08]'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-4 h-4" />
                <span>Qo'shildi</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-4 h-4" />
                <span>Savatga</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

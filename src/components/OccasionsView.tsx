import { useMemo, useState } from 'react';
import { Calculator, Compass, Droplets, ShoppingBag, SprayCan } from 'lucide-react';
import type { PerfumeItem, VariantGroup } from '../types/perfume';
import {
  OCCASION_TAGS,
  VARIANTS,
  calcGramPrice,
  formatSom,
  minGramsForGroup,
} from '../types/perfume';
import { PerfumeCard } from './PerfumeCard';

interface OccasionsViewProps {
  perfumes: PerfumeItem[];
  onAddToCart: (item: PerfumeItem, group: VariantGroup, grams: number) => void;
  onOpenDetail: (item: PerfumeItem, initialGroup?: VariantGroup, initialGrams?: number) => void;
}

export function OccasionsView({ perfumes, onAddToCart, onOpenDetail }: OccasionsViewProps) {
  const [selectedOccasion, setSelectedOccasion] = useState<string>(OCCASION_TAGS[0].id);

  // Gram Calculator state
  const [calcPerfumeId, setCalcPerfumeId] = useState(perfumes[0]?.id || '');
  const [calcGroup, setCalcGroup] = useState<VariantGroup>('surtiladigan');
  const [calcCustomGrams, setCalcCustomGrams] = useState(3);
  const [calcSpraysPerDay, setCalcSpraysPerDay] = useState(3);

  const matchedPerfumes = useMemo(
    () => perfumes.filter((p) => p.occasions?.includes(selectedOccasion)),
    [perfumes, selectedOccasion]
  );

  const activeTag = OCCASION_TAGS.find((t) => t.id === selectedOccasion) || OCCASION_TAGS[0];
  const calcPerfume = perfumes.find((p) => p.id === calcPerfumeId) || perfumes[0];

  const minG = minGramsForGroup(calcGroup);
  const effectiveG = Math.max(minG, Math.round(calcCustomGrams || minG));
  const customPrice = calcPerfume ? calcGramPrice(calcPerfume, calcGroup, effectiveG) : 0;
  const customDays =
    calcGroup === 'surtiladigan'
      ? Math.max(7, Math.round(((effectiveG * 15) * 3) / calcSpraysPerDay))
      : Math.max(7, Math.round(((effectiveG * 6) * 3) / calcSpraysPerDay));

  return (
    <section className="space-y-8">
      {/* Curated Occasion Selector (No AI, pure admin-curated tags) */}
      <div className="p-6 sm:p-8 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#D4AF37] flex items-center gap-1.5">
            <Compass className="w-4 h-4" />
            <span>Holat va Tadbir bo'yicha Tayyor To'plamlar</span>
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#FAF6EE] mt-1">
            Qayerga borishingizni tanlang — mos atirlarni ko'rsatamiz
          </h2>
          <p className="text-sm text-[#A39887] mt-2">
            Har bir bo'limga parfumerlarimiz tomonidan saralangan eng mos atirlar biriktirilgan.
          </p>
        </div>

        {/* Occasion Preset Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {OCCASION_TAGS.map((tag) => {
            const count = perfumes.filter((p) => p.occasions?.includes(tag.id)).length;
            const active = selectedOccasion === tag.id;
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => setSelectedOccasion(tag.id)}
                className={`p-4 rounded-2xl border text-left transition-colors flex flex-col justify-between gap-2 ${
                  active
                    ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#FAF6EE]'
                    : 'bg-[#181511] border-[#2A231A] text-[#BFB5A4] hover:border-[#D4AF37]/50'
                }`}
              >
                <div>
                  <div className="text-sm font-semibold text-[#FAF6EE] leading-snug">
                    {tag.title}
                  </div>
                  <div className="text-[11px] text-[#9E9382] mt-1 leading-relaxed">
                    {tag.subtitle}
                  </div>
                </div>
                <div className="text-[11px] font-mono text-[#D4AF37] tabular-nums pt-1">
                  {count} ta atir
                </div>
              </button>
            );
          })}
        </div>

        {/* Filtered Perfumes for Active Occasion */}
        <div className="pt-4 border-t border-[#241F17] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#FAF6EE]">
                {activeTag.title}
              </h3>
              <p className="text-xs text-[#9E9382]">{activeTag.subtitle}</p>
            </div>
            <span className="font-mono text-xs text-[#E8C96B] tabular-nums">
              {matchedPerfumes.length} ta atir biriktirilgan
            </span>
          </div>

          {matchedPerfumes.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#181511] border border-[#272119] text-center text-sm text-[#9E9382]">
              Hozircha bu toifaga atir biriktirilmagan. Admin paneldan atirlarga teg biriktirish
              mumkin.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {matchedPerfumes.map((item) => (
                <PerfumeCard
                  key={item.id}
                  item={item}
                  onAddToCart={onAddToCart}
                  onOpenDetail={onOpenDetail}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Gram & Cost-per-Day Calculator */}
      {calcPerfume && (
        <div className="p-6 sm:p-8 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#D4AF37] font-medium">
                <Calculator className="w-4 h-4" />
                <span>Gramm va Tejamkorlik Kalkulyatori</span>
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#FAF6EE] mt-1">
                Tanlangan gramm necha kunga yetadi?
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={calcPerfume.id}
                onChange={(e) => setCalcPerfumeId(e.target.value)}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#1B1712] border border-[#2E271E] text-xs text-[#FAF6EE]"
              >
                {perfumes.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.code || '—'}] {p.brand} {p.name}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#1B1712] border border-[#2E271E] text-xs">
                <span className="text-[#9E9382]">Kunlik ishlatish:</span>
                {[2, 3, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCalcSpraysPerDay(n)}
                    className={`px-2 py-1 rounded-md font-mono tabular-nums ${
                      calcSpraysPerDay === n
                        ? 'bg-[#D4AF37] text-[#0B0A08] font-semibold'
                        : 'text-[#B5AA99]'
                    }`}
                  >
                    {n}×
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Interactive custom gram estimator */}
          <div className="p-4 rounded-xl bg-[#191612] border border-[#2D251B] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCalcGroup('surtiladigan');
                  setCalcCustomGrams(2);
                }}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                  calcGroup === 'surtiladigan'
                    ? 'bg-[#D4AF37] text-[#0B0A08] font-semibold'
                    : 'bg-[#12100D] text-[#BFB5A4]'
                }`}
              >
                <Droplets className="w-3.5 h-3.5" />
                <span>Surtiladigan (min 2gr)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCalcGroup('sepiladigan');
                  setCalcCustomGrams(5);
                }}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                  calcGroup === 'sepiladigan'
                    ? 'bg-[#D4AF37] text-[#0B0A08] font-semibold'
                    : 'bg-[#12100D] text-[#BFB5A4]'
                }`}
              >
                <SprayCan className="w-3.5 h-3.5" />
                <span>Sepiladigan (min 5gr)</span>
              </button>

              <div className="flex items-center gap-1.5 bg-[#12100D] border border-[#2E271E] rounded-lg px-2.5 min-h-[38px]">
                <input
                  type="number"
                  min={minG}
                  max={200}
                  value={calcCustomGrams}
                  onChange={(e) => setCalcCustomGrams(Math.max(0, Number(e.target.value)))}
                  onBlur={() => setCalcCustomGrams(effectiveG)}
                  className="w-12 bg-transparent text-xs font-mono text-[#FAF6EE] text-center focus:outline-none tabular-nums"
                />
                <span className="text-xs text-[#9E9382]">gr</span>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-4">
              <div className="text-xs">
                <div className="text-[#FAF6EE] font-medium tabular-nums">
                  ~{customDays} kun · kuniga {formatSom(Math.round(customPrice / customDays))}
                </div>
                <div className="font-mono text-[#E8C96B] font-semibold tabular-nums">
                  {formatSom(customPrice)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAddToCart(calcPerfume, calcGroup, effectiveG)}
                className="min-h-[40px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0A08] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Savatga</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {VARIANTS.map((v) => {
              const price = calcGramPrice(calcPerfume, v.group, v.g);
              const baseDays = v.group === 'surtiladigan' ? v.g * 15 : v.g * 6;
              const adjustedDays = Math.max(7, Math.round((baseDays * 3) / calcSpraysPerDay));
              const perDay = Math.round(price / adjustedDays);
              return (
                <div
                  key={v.k}
                  className="p-4 rounded-xl bg-[#181511] border border-[#272119] flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FAF6EE]">
                      {v.group === 'surtiladigan' ? (
                        <Droplets className="w-3.5 h-3.5 text-[#D4AF37]" />
                      ) : (
                        <SprayCan className="w-3.5 h-3.5 text-[#D4AF37]" />
                      )}
                      <span>{v.label}</span>
                    </div>
                    <div className="text-xs text-[#9E9382] mt-1 tabular-nums">
                      ~{adjustedDays} kun · kuniga {formatSom(perDay)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddToCart(calcPerfume, v.group, v.g)}
                    className="min-h-[38px] px-3 rounded-lg border border-[#352C20] hover:border-[#D4AF37] text-xs font-mono text-[#E8C96B] tabular-nums"
                  >
                    {formatSom(price)}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

import { useState } from 'react';
import { Award, Check, Clock, MapPin, Phone, ShieldCheck, Truck } from 'lucide-react';
import type { BranchItem } from '../types/perfume';
import { BranchLocationMap } from './BranchLocationMap';

interface BranchesViewProps {
  branches: BranchItem[];
  preferredBranchId?: number;
  onSelectPreferredBranch: (branchId: number) => void;
}

export function BranchesView({
  branches,
  preferredBranchId,
  onSelectPreferredBranch,
}: BranchesViewProps) {
  const cities = ['Hammasi', ...Array.from(new Set(branches.map((b) => b.city)))];
  const [activeCity, setActiveCity] = useState('Hammasi');

  const filtered =
    activeCity === 'Hammasi' ? branches : branches.filter((b) => b.city === activeCity);

  return (
    <section className="space-y-8">
      {/* Header & City Filter */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#D4AF37]">O'zbekiston bo'ylab 8 ta rasmiy filial</p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#FAF6EE] mt-1">
            ANNUR PARFUME Filiallari va Xarita
          </h2>
          <p className="text-sm text-[#A39887] mt-1">
            Xaritadan filialni bosing yoki o'zingizga yaqin do'konni tanlang — olib ketish mutlaqo bepul.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#14120F] border border-[#28221A] rounded-xl">
          {cities.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => setActiveCity(city)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                activeCity === city
                  ? 'bg-[#D4AF37] text-[#0B0A08] font-semibold'
                  : 'text-[#B5AA99] hover:text-[#FAF6EE]'
              }`}
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      {/* Live Interactive Map of 8 ANNUR Branches */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[#D4AF37] flex items-center gap-1.5">
            <MapPin className="w-4 h-4" />
            <span>Jonli Xarita — Barcha ANNUR PARFUME do'konlari</span>
          </span>
          <span className="text-[#9E9382]">
            Belgini bosing va manzil hamda ish vaqtini ko'ring
          </span>
        </div>

        <BranchLocationMap
          mode="branches"
          branches={filtered}
          selectedBranchId={preferredBranchId}
          onSelectBranch={(b) => onSelectPreferredBranch(b.id)}
          heightClass="h-[340px] sm:h-[420px]"
        />
      </div>

      {/* 8 Official Branches Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {filtered.map((branch) => {
          const isPreferred = preferredBranchId === branch.id;
          return (
            <div
              key={branch.id}
              className={`p-5 rounded-2xl border transition-colors flex flex-col justify-between gap-4 ${
                isPreferred
                  ? 'bg-[#19150E] border-[#D4AF37]'
                  : 'bg-[#14120F] border-[#28221A] hover:border-[#423727]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[#D4AF37] font-semibold">
                    0{branch.id} · {branch.city}
                  </span>
                  {isPreferred && (
                    <span className="text-[#86EFAC] font-medium flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      Tanlangan
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-base font-semibold text-[#FAF6EE] leading-snug">
                    {branch.title}
                  </h3>
                  <p className="text-sm text-[#BFB5A4] mt-1 flex items-start gap-1.5">
                    <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                    <span>{branch.landmark}</span>
                  </p>
                </div>

                <div className="space-y-1 text-xs text-[#9E9382] pt-1">
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-[#A39887]" />
                    <span className="tabular-nums">{branch.hours}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#A39887]" />
                    <a
                      href={`tel:${branch.phone.replace(/\s+/g, '')}`}
                      className="font-mono hover:text-[#D4AF37] tabular-nums"
                    >
                      {branch.phone}
                    </a>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectPreferredBranch(branch.id)}
                className={`min-h-[40px] w-full rounded-xl text-xs font-semibold transition-colors border ${
                  isPreferred
                    ? 'bg-[#D4AF37] text-[#0B0A08] border-[#D4AF37]'
                    : 'bg-[#1B1712] text-[#E8C96B] border-[#31291E] hover:border-[#D4AF37]/60'
                }`}
              >
                {isPreferred ? 'Asosiy filialim' : 'Filialni tanlash'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Brand Guarantees */}
      <div className="p-6 sm:p-8 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-6">
        <div className="max-w-2xl">
          <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#FAF6EE]">
            Nima uchun mijozlar ANNUR PARFUME ni tanlaydi?
          </h3>
          <p className="text-sm text-[#A39887] mt-2 leading-relaxed">
            Barcha atirlarimiz maxsus alyuminiy idishlarda keltiriladi va har bir mijozga xohlagan
            grammida (2 grammdan boshlab) aniq tarozida quyib beriladi.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-[#191612] border border-[#272119] space-y-1.5">
            <Award className="w-5 h-5 text-[#D4AF37]" />
            <div className="text-sm font-semibold text-[#FAF6EE]">Premium Konsentratlar</div>
            <p className="text-xs text-[#9E9382]">24–48 soatgacha saqlanuvchi yuqori ekstraktlar.</p>
          </div>
          <div className="p-4 rounded-xl bg-[#191612] border border-[#272119] space-y-1.5">
            <ShieldCheck className="w-5 h-5 text-[#D4AF37]" />
            <div className="text-sm font-semibold text-[#FAF6EE]">Aniq Tarozi Kafolati</div>
            <p className="text-xs text-[#9E9382]">Alyuminiy kanistrdan sof va toza quyish.</p>
          </div>
          <div className="p-4 rounded-xl bg-[#191612] border border-[#272119] space-y-1.5">
            <Truck className="w-5 h-5 text-[#D4AF37]" />
            <div className="text-sm font-semibold text-[#FAF6EE]">Tez Yetkazib Berish</div>
            <p className="text-xs text-[#9E9382]">GPS xarita orqali aniq manzilgacha kuryer xizmati.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

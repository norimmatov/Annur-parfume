import { useState } from 'react';
import {
  ArrowRight,
  Gift,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type {
  BranchItem,
  OrderRecord,
  PerfumeItem,
  StoreSettings,
  VariantGroup,
} from '../types/perfume';
import { calcGramPrice, formatSom } from '../types/perfume';
import { BranchLocationMap } from './BranchLocationMap';

export interface CartEntry {
  perfumeId: string;
  group: VariantGroup;
  grams: number;
  qty: number;
}

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartEntry[];
  perfumes: PerfumeItem[];
  branches: BranchItem[];
  settings: StoreSettings;
  customerProfile: {
    customerId: string;
    name: string;
    phone: string;
    address: string;
    preferredBranchId?: number;
  };
  onAddSuggestion: (item: PerfumeItem, group: VariantGroup, grams: number) => void;
  onUpdateQty: (perfumeId: string, group: VariantGroup, grams: number, delta: number) => void;
  onRemoveItem: (perfumeId: string, group: VariantGroup, grams: number) => void;
  onOrderCreated: (
    order: OrderRecord,
    profilePatch: { name: string; phone: string; address: string; preferredBranchId?: number }
  ) => void;
}

export function CartDrawer({
  open,
  onClose,
  cart,
  perfumes,
  branches,
  settings,
  customerProfile,
  onAddSuggestion,
  onUpdateQty,
  onRemoveItem,
  onOrderCreated,
}: CartDrawerProps) {
  const [deliveryType, setDeliveryType] = useState<'delivery' | 'pickup'>('delivery');
  const [paymentType, setPaymentType] = useState<'cash' | 'card' | 'click_payme'>('click_payme');
  const [name, setName] = useState(customerProfile.name);
  const [phone, setPhone] = useState(customerProfile.phone);
  const [address, setAddress] = useState(customerProfile.address);
  const [branchId, setBranchId] = useState<number>(
    customerProfile.preferredBranchId || branches[0]?.id || 1
  );
  const [customerCoords, setCustomerCoords] = useState<{ lat: number; lng: number } | undefined>(
    undefined
  );
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [snappedMessage, setSnappedMessage] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const lines = cart
    .map((entry) => {
      const item = perfumes.find((p) => p.id === entry.perfumeId);
      if (!item) return null;
      const unitPrice = calcGramPrice(item, entry.group, entry.grams);
      const groupName = entry.group === 'surtiladigan' ? 'Surtiladigan' : 'Sepiladigan';
      return {
        ...entry,
        item,
        unitPrice,
        variantLabel: `${groupName} · ${entry.grams} gr`,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x && x.unitPrice > 0));

  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.qty, 0);
  const freeThreshold = settings.freeDeliveryFrom || 0;
  const sampleThreshold = settings.freeSampleThreshold || 200000;
  const deliveryFee =
    deliveryType === 'pickup' || (freeThreshold > 0 && subtotal >= freeThreshold)
      ? 0
      : settings.deliveryFee;
  const total = subtotal + deliveryFee;

  const remainingForFree = freeThreshold > 0 ? Math.max(0, freeThreshold - subtotal) : 0;
  const freeProgress =
    freeThreshold > 0 ? Math.min(100, Math.round((subtotal / freeThreshold) * 100)) : 100;

  const remainingForSample = sampleThreshold > 0 ? Math.max(0, sampleThreshold - subtotal) : 0;
  const sampleProgress =
    sampleThreshold > 0 ? Math.min(100, Math.round((subtotal / sampleThreshold) * 100)) : 100;
  const bonusPointsEarned = Math.floor(total / 1000);

  // Suggest a popular perfume not currently in cart for quick pair-adding
  const cartIds = new Set(lines.map((l) => l.perfumeId));
  const pairSuggestions = perfumes
    .filter((p) => p.available && !cartIds.has(p.id))
    .slice(0, 2);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !phone.trim()) {
      setError("Ismingiz va telefon raqamingizni kiriting.");
      return;
    }
    if (deliveryType === 'delivery' && !locationConfirmed) {
      setError(
        "Manzil yuborishdan oldin xaritadan hozirgi joylashuvingizni aniqlashtiring (GPS tugmasini bosing yoki xaritani bosing)."
      );
      return;
    }
    if (deliveryType === 'delivery' && !address.trim() && !customerCoords) {
      setError("Yetkazib berish manzilini kiriting.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: customerProfile.customerId,
          clientName: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
          locationCoords: customerCoords,
          branchId,
          deliveryType,
          paymentType,
          note: note.trim(),
          items: lines.map((l) => ({
            perfumeId: l.perfumeId,
            group: l.group,
            grams: l.grams,
            qty: l.qty,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Buyurtma yuborilmadi.');
      onOrderCreated(data.order, {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        preferredBranchId: branchId,
      });
      setNote('');
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
      <div
        className="w-full max-w-xl h-full bg-[#110F0C] border-l border-[#292219] flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label="Savat va Tezkor Rasmiylashtirish"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#251F17] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#D4AF37]" />
            <h2 className="font-display text-2xl font-semibold text-[#FAF6EE]">
              Savat ({lines.reduce((s, l) => s + l.qty, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Savatni yopish"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#A39887] hover:text-[#FAF6EE]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {lines.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-[#4F4435] mx-auto" />
              <p className="text-base font-medium text-[#FAF6EE]">Savatingiz hozircha bo'sh</p>
              <p className="text-sm text-[#9E9382] max-w-xs mx-auto">
                Katalogdan o'zingizga yoqqan surtiladigan (min 2 gr) yoki sepiladigan (min 5 gr) atirni
                tanlang.
              </p>
            </div>
          ) : (
            <>
              {/* Marketing Incentive Progress Bars */}
              <div className="space-y-2.5">
                {sampleThreshold > 0 && (
                  <div className="p-3 rounded-xl bg-[#171410] border border-[#2C2419] space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#E8DFCE] flex items-center gap-1.5">
                        <Gift className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>
                          {remainingForSample === 0
                            ? "Tabriklaymiz! Buyurtmangizga 2 gr sovg'a tester qo'shildi"
                            : `Yana ${formatSom(remainingForSample)} qo'shsangiz — 2 gr bepul probnik sovg'a!`}
                        </span>
                      </span>
                      <span className="font-mono text-[#D4AF37] tabular-nums">{sampleProgress}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#262018] overflow-hidden">
                      <div
                        className="h-full bg-[#D4AF37] transition-all duration-300"
                        style={{ width: `${sampleProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {freeThreshold > 0 && deliveryType === 'delivery' && (
                  <div className="p-3 rounded-xl bg-[#171410] border border-[#272119] space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#D9CEBC]">
                        {remainingForFree === 0
                          ? "Bepul kuryer yetkazib berish faollashdi"
                          : `Bepul yetkazish uchun yana ${formatSom(remainingForFree)} qo'shing`}
                      </span>
                      <span className="font-mono text-[#86EFAC] tabular-nums">{freeProgress}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#262018] overflow-hidden">
                      <div
                        className="h-full bg-[#22C55E] transition-all duration-300"
                        style={{ width: `${freeProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Cart Items */}
              <div className="divide-y divide-[#231D15]">
                {lines.map((l) => (
                  <div
                    key={`${l.perfumeId}-${l.group}-${l.grams}`}
                    className="py-3 flex items-center gap-3.5"
                  >
                    <img
                      src={l.item.photo || '/src/assets/images/perfume_oud_noir_1795892407775.jpg'}
                      alt={l.item.name}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-xl object-cover bg-[#1B1712] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-[#FAF6EE] truncate">
                        {l.item.brand} {l.item.name}
                      </div>
                      <div className="text-xs text-[#A39887]">{l.variantLabel}</div>
                      <div className="font-mono text-xs font-semibold text-[#E8C96B] mt-0.5 tabular-nums">
                        {formatSom(l.unitPrice * l.qty)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(l.perfumeId, l.group, l.grams, -1)}
                        className="min-h-[36px] min-w-[36px] rounded-lg bg-[#1A1611] border border-[#2C251C] flex items-center justify-center text-[#FAF6EE]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center font-mono text-xs tabular-nums">{l.qty}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(l.perfumeId, l.group, l.grams, 1)}
                        className="min-h-[36px] min-w-[36px] rounded-lg bg-[#1A1611] border border-[#2C251C] flex items-center justify-center text-[#FAF6EE]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(l.perfumeId, l.group, l.grams)}
                        aria-label="O'chirish"
                        className="min-h-[36px] min-w-[36px] rounded-lg text-[#8D8272] hover:text-[#F87171] flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* 1-Tap Cross-Sell Pair Add */}
              {pairSuggestions.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#16130E] border border-[#2B2318] space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#D4AF37]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Sinab ko'rish uchun 2 grammlik ham qo'shing</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {pairSuggestions.map((sg) => {
                      const p2 = calcGramPrice(sg, 'surtiladigan', 2);
                      return (
                        <button
                          key={sg.id}
                          type="button"
                          onClick={() => onAddSuggestion(sg, 'surtiladigan', 2)}
                          className="p-2.5 rounded-xl bg-[#1C1812] border border-[#30281C] hover:border-[#D4AF37] text-left flex items-center justify-between gap-2 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#FAF6EE] truncate">
                              {sg.name}
                            </div>
                            <div className="text-[11px] text-[#9E9382]">2 gr surtiladigan</div>
                          </div>
                          <span className="font-mono text-[11px] font-semibold text-[#E8C96B] shrink-0 tabular-nums">
                            +{formatSom(p2)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Checkout Form */}
              <form
                id="checkout-form"
                onSubmit={handleCheckout}
                className="space-y-4 pt-3 border-t border-[#251F17]"
              >
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0D0B09] border border-[#251F17]">
                  <button
                    type="button"
                    onClick={() => {
                      setDeliveryType('delivery');
                      setSnappedMessage('');
                    }}
                    className={`min-h-[42px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      deliveryType === 'delivery'
                        ? 'bg-[#D4AF37] text-[#0B0A08]'
                        : 'text-[#B5AA99] hover:text-[#FAF6EE]'
                    }`}
                  >
                    <Truck className="w-4 h-4" />
                    <span>Yetkazib berish</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryType('pickup')}
                    className={`min-h-[42px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      deliveryType === 'pickup'
                        ? 'bg-[#D4AF37] text-[#0B0A08]'
                        : 'text-[#B5AA99] hover:text-[#FAF6EE]'
                    }`}
                  >
                    <MapPin className="w-4 h-4" />
                    <span>Filialdan olib ketaman</span>
                  </button>
                </div>

                {/* Mandatory Interactive Map Pin Confirmation */}
                <div className="p-3.5 rounded-2xl bg-[#16130E] border border-[#2D251A] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#E8C96B]">
                      {deliveryType === 'delivery'
                        ? '1. Xaritadan hozirgi joylashuvingizni aniqlashtiring *'
                        : '1. Xaritadan filialni tasdiqlang'}
                    </span>
                    {locationConfirmed && (
                      <span className="text-[11px] font-medium text-[#86EFAC]">Tasdiqlandi</span>
                    )}
                  </div>

                  {snappedMessage && (
                    <div className="p-2.5 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37] text-xs text-[#F4E29C]">
                      {snappedMessage}
                    </div>
                  )}

                  <BranchLocationMap
                    mode="checkout"
                    branches={branches}
                    selectedBranchId={branchId}
                    customerCoords={customerCoords}
                    heightClass="h-[240px]"
                    onSelectBranch={(b) => {
                      setBranchId(b.id);
                      setDeliveryType('pickup');
                      setLocationConfirmed(true);
                      setSnappedMessage(
                        `"${b.title}" filiali tanlandi — "Shu filialdan olib ketaman" rejimi faollashtirildi.`
                      );
                    }}
                    onCustomerLocationChange={(coords, snappedBranch) => {
                      setCustomerCoords(coords);
                      setLocationConfirmed(true);
                      if (snappedBranch) {
                        setBranchId(snappedBranch.id);
                        setDeliveryType('pickup');
                        setSnappedMessage(
                          `Nuqtangiz "${snappedBranch.title}" filiali ustiga keldi — "Shu filialdan olib ketaman" varianti tanlandi.`
                        );
                      } else {
                        setSnappedMessage('');
                      }
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#A39887] mb-1">Ismingiz</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Masalan: Azizbek"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#181511] border border-[#2B241B] text-sm text-[#FAF6EE] focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#A39887] mb-1">Telefon raqam</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+998 90 123 45 67"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#181511] border border-[#2B241B] text-sm text-[#FAF6EE] font-mono focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#A39887] mb-1">
                    {deliveryType === 'pickup'
                      ? 'Qaysi filialdan olib ketasiz?'
                      : "Eng yaqin filial (jo'natish uchun)"}
                  </label>
                  <select
                    value={branchId}
                    onChange={(e) => setBranchId(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#181511] border border-[#2B241B] text-sm text-[#FAF6EE] focus:outline-none focus:border-[#D4AF37]"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.id}. {b.city} — {b.title} ({b.landmark})
                      </option>
                    ))}
                  </select>
                </div>

                {deliveryType === 'delivery' && (
                  <div>
                    <label className="block text-xs text-[#A39887] mb-1">
                      Mo'ljal / Ko'cha va xonadon (kuryer uchun)
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Shahar, ko'cha, uy va podyezd raqami"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#181511] border border-[#2B241B] text-sm text-[#FAF6EE] focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs text-[#A39887] mb-1.5">To'lov turi</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'click_payme', label: 'Click / Payme' },
                      { id: 'card', label: 'Karta orqali' },
                      { id: 'cash', label: 'Naqd pul' },
                    ].map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentType(pm.id as 'cash' | 'card' | 'click_payme')}
                        className={`min-h-[40px] px-2 rounded-xl text-xs font-medium border transition-colors ${
                          paymentType === pm.id
                            ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F4E29C]'
                            : 'border-[#292219] bg-[#181511] text-[#B5AA99]'
                        }`}
                      >
                        {pm.label}
                      </button>
                    ))}
                  </div>
                  {paymentType === 'card' && settings.cardInfo && (
                    <p className="mt-2 text-xs font-mono text-[#D4AF37]">{settings.cardInfo}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs text-[#A39887] mb-1">Qo'shimcha izoh (ixtiyoriy)</label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Masalan: Sovg'a qutisiga solib bering"
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#181511] border border-[#2B241B] text-sm text-[#FAF6EE] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                {error && (
                  <p className="text-xs text-[#F87171] bg-[#3B1818]/40 border border-[#7F1D1D] px-3 py-2 rounded-xl">
                    {error}
                  </p>
                )}
              </form>
            </>
          )}
        </div>

        {/* Footer Totals & Submit */}
        {lines.length > 0 && (
          <div className="p-5 border-t border-[#251F17] bg-[#14110E] space-y-3 shrink-0">
            <div className="space-y-1 text-xs text-[#B5AA99]">
              <div className="flex justify-between">
                <span>Mahsulotlar</span>
                <span className="font-mono tabular-nums">{formatSom(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Yetkazib berish</span>
                <span className="font-mono tabular-nums">
                  {deliveryFee > 0 ? formatSom(deliveryFee) : 'Bepul'}
                </span>
              </div>
              <div className="flex justify-between text-[#D4AF37]">
                <span>Keshbek bonus ball</span>
                <span className="font-mono tabular-nums">+{bonusPointsEarned} ball</span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#FAF6EE] pt-1.5 border-t border-[#251F17]">
                <span>Jami</span>
                <span className="font-mono text-[#E8C96B] tabular-nums">{formatSom(total)}</span>
              </div>
            </div>

            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-60 text-[#0B0A08] font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <span>{submitting ? 'Buyurtma yuborilmoqda...' : 'Buyurtmani tasdiqlash'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

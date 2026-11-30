import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Search,
  Truck,
  User,
} from 'lucide-react';
import type { BranchItem, OrderRecord, OrderStatus } from '../types/perfume';
import { formatSom } from '../types/perfume';

interface OrdersTrackerViewProps {
  orders: OrderRecord[];
  branches: BranchItem[];
  sseConnected: boolean;
  customerProfile: {
    customerId: string;
    name: string;
    phone: string;
    address: string;
    preferredBranchId?: number;
  };
  onSaveProfile: (patch: { name: string; phone: string; address: string }) => void;
  onLookupOrder: (orderId: string) => Promise<OrderRecord | null>;
  onReorder: (order: OrderRecord) => void;
}

const STEPS: { key: OrderStatus; label: string; icon: typeof Clock }[] = [
  { key: 'accepted', label: 'Qabul qilindi', icon: Clock },
  { key: 'preparing', label: 'Tayyorlanmoqda', icon: Package },
  { key: 'on_the_way', label: "Yo'lda", icon: Truck },
  { key: 'delivered', label: 'Yetkazildi', icon: CheckCircle2 },
];

const STATUS_LABELS: Record<OrderStatus, { text: string; tone: string }> = {
  accepted: { text: 'Qabul qilindi', tone: 'text-[#FBBF24]' },
  preparing: { text: 'Tayyorlanmoqda', tone: 'text-[#60A5FA]' },
  on_the_way: { text: "Kuryer yo'lda", tone: 'text-[#D4AF37]' },
  delivered: { text: 'Yetkazildi', tone: 'text-[#4ADE80]' },
  cancelled: { text: 'Bekor qilindi', tone: 'text-[#F87171]' },
};

export function OrdersTrackerView({
  orders,
  branches,
  sseConnected,
  customerProfile,
  onSaveProfile,
  onLookupOrder,
  onReorder,
}: OrdersTrackerViewProps) {
  const [trackCode, setTrackCode] = useState('');
  const [lookedUpOrder, setLookedUpOrder] = useState<OrderRecord | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState(customerProfile.name);
  const [profilePhone, setProfilePhone] = useState(customerProfile.phone);
  const [profileAddress, setProfileAddress] = useState(customerProfile.address);

  const activeOrder =
    lookedUpOrder ||
    orders.find((o) => ['accepted', 'preparing', 'on_the_way'].includes(o.status)) ||
    orders[0] ||
    null;

  const totalSpent = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((s, o) => s + o.total, 0);
  const loyaltyPoints = Math.floor(totalSpent / 1000);
  const preferredBranch = branches.find((b) => b.id === customerProfile.preferredBranchId);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    const code = trackCode.trim().toUpperCase();
    if (!code) return;
    const found = await onLookupOrder(code);
    if (!found) {
      setLookupError(`"${code}" raqamli buyurtma topilmadi.`);
    } else {
      setLookedUpOrder(found);
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({
      name: profileName.trim() || 'Mehmon',
      phone: profilePhone.trim(),
      address: profileAddress.trim(),
    });
    setEditingProfile(false);
  };

  const stepIndex = activeOrder
    ? STEPS.findIndex((s) => s.key === activeOrder.status)
    : -1;

  return (
    <section className="space-y-8">
      {/* Top Grid: Customer Cabinet + Real-Time Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Shaxsiy Kabinet */}
        <div className="lg:col-span-5 p-6 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
                <User className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#FAF6EE]">
                  Shaxsiy Kabinet
                </h2>
                <p className="text-xs text-[#9E9382] font-mono">{customerProfile.customerId}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditingProfile((v) => !v)}
              className="min-h-[36px] px-3 rounded-lg border border-[#2E271E] text-xs font-medium text-[#E8C96B] hover:border-[#D4AF37]"
            >
              {editingProfile ? 'Bekor qilish' : 'Tahrirlash'}
            </button>
          </div>

          {editingProfile ? (
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Ismingiz"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-sm text-[#FAF6EE]"
              />
              <input
                type="tel"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                placeholder="+998 90 123 45 67"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-sm font-mono text-[#FAF6EE]"
              />
              <input
                type="text"
                value={profileAddress}
                onChange={(e) => setProfileAddress(e.target.value)}
                placeholder="Asosiy manzil"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-sm text-[#FAF6EE]"
              />
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl bg-[#D4AF37] text-[#0B0A08] font-semibold text-xs"
              >
                Saqlash
              </button>
            </form>
          ) : (
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between py-1.5 border-b border-[#221D15]">
                <span className="text-[#9E9382]">Mijoz</span>
                <span className="text-[#FAF6EE] font-medium">{customerProfile.name}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#221D15]">
                <span className="text-[#9E9382]">Telefon</span>
                <span className="font-mono text-[#FAF6EE] tabular-nums">
                  {customerProfile.phone || 'Kiritilmagan'}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#221D15]">
                <span className="text-[#9E9382]">Tanlangan filial</span>
                <span className="text-[#FAF6EE] text-right">
                  {preferredBranch ? `${preferredBranch.city} (${preferredBranch.title})` : 'Tanlanmagan'}
                </span>
              </div>
            </div>
          )}

          {/* Customer Metrics */}
          <div className="grid grid-cols-3 gap-3 pt-1">
            <div className="p-3 rounded-xl bg-[#191612] border border-[#272119]">
              <div className="text-[11px] text-[#9E9382]">Buyurtmalar</div>
              <div className="font-mono text-lg font-bold text-[#FAF6EE] mt-0.5 tabular-nums">
                {orders.length}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#191612] border border-[#272119]">
              <div className="text-[11px] text-[#9E9382]">Bonus ball</div>
              <div className="font-mono text-lg font-bold text-[#D4AF37] mt-0.5 tabular-nums">
                {loyaltyPoints}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#191612] border border-[#272119]">
              <div className="text-[11px] text-[#9E9382]">Jami xarid</div>
              <div className="font-mono text-xs font-bold text-[#FAF6EE] mt-1.5 tabular-nums">
                {formatSom(totalSpent)}
              </div>
            </div>
          </div>
        </div>

        {/* Real-Time Delivery Tracking */}
        <div className="lg:col-span-7 p-6 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs">
                <span
                  className={`w-2 h-2 rounded-full ${
                    sseConnected ? 'bg-[#4ADE80]' : 'bg-[#FBBF24]'
                  }`}
                />
                <span className="text-[#A39887]">
                  {sseConnected ? 'Real vaqt kuzatuvi faol (SSE)' : 'Qayta ulanmoqda...'}
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#FAF6EE] mt-0.5">
                Yetkazib berish holati
              </h2>
            </div>

            <form onSubmit={handleLookup} className="flex items-center gap-2">
              <input
                type="text"
                value={trackCode}
                onChange={(e) => setTrackCode(e.target.value)}
                placeholder="ORD-1008"
                className="w-32 sm:w-36 min-h-[40px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-xs font-mono text-[#FAF6EE] focus:outline-none focus:border-[#D4AF37]"
              />
              <button
                type="submit"
                aria-label="Buyurtmani qidirish"
                className="min-h-[40px] px-3 rounded-xl bg-[#1F1A14] border border-[#352C20] text-[#E8C96B] hover:border-[#D4AF37] flex items-center gap-1.5 text-xs font-medium"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Tekshirish</span>
              </button>
            </form>
          </div>

          {lookupError && (
            <p className="text-xs text-[#F87171]">{lookupError}</p>
          )}

          {activeOrder ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#191612] border border-[#272119]">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-base font-bold text-[#E8C96B]">
                      #{activeOrder.orderId}
                    </span>
                    <span aria-hidden="true" className="text-[#6E6558]">·</span>
                    <span className={`text-xs font-semibold ${STATUS_LABELS[activeOrder.status].tone}`}>
                      {STATUS_LABELS[activeOrder.status].text}
                    </span>
                  </div>
                  <p className="text-xs text-[#A39887] mt-1 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>{activeOrder.address}</span>
                  </p>
                </div>

                <div className="text-right">
                  {activeOrder.etaMinutes && activeOrder.etaMinutes > 0 && activeOrder.status !== 'delivered' && activeOrder.status !== 'cancelled' ? (
                    <>
                      <div className="text-[11px] text-[#9E9382]">Taxminiy vaqt</div>
                      <div className="font-mono text-sm font-semibold text-[#FAF6EE] tabular-nums">
                        ~{activeOrder.etaMinutes} daqiqa
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-[11px] text-[#9E9382]">Summa</div>
                      <div className="font-mono text-sm font-semibold text-[#E8C96B] tabular-nums">
                        {formatSom(activeOrder.total)}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* 4-Step Live Progress */}
              {activeOrder.status !== 'cancelled' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {STEPS.map((step, i) => {
                    const Icon = step.icon;
                    const done = stepIndex >= i;
                    const current = stepIndex === i;
                    return (
                      <div
                        key={step.key}
                        className={`p-3 rounded-xl border transition-colors ${
                          current
                            ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#FAF6EE]'
                            : done
                            ? 'bg-[#191612] border-[#383024] text-[#D9CEBC]'
                            : 'bg-[#110F0C] border-[#221D15] text-[#6E6558]'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 mb-1.5 ${
                            done ? 'text-[#D4AF37]' : 'text-[#574E42]'
                          }`}
                        />
                        <div className="text-xs font-semibold">{step.label}</div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Courier & Timeline */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[#A39887]">Jarayon tarixi</div>
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {[...activeOrder.timeline].reverse().map((ev, idx) => (
                      <div
                        key={`${ev.status}-${idx}`}
                        className="flex items-start justify-between gap-2 text-xs py-1.5 border-b border-[#221D15] last:border-0"
                      >
                        <div>
                          <div className="text-[#FAF6EE] font-medium">{ev.label}</div>
                          {ev.note && <div className="text-[#9E9382] mt-0.5">{ev.note}</div>}
                        </div>
                        <span className="font-mono text-[11px] text-[#8D8272] shrink-0 tabular-nums">
                          {new Date(ev.timestamp).toLocaleTimeString('uz-UZ', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#191612] border border-[#272119] space-y-2 text-xs">
                  <div className="font-medium text-[#D4AF37]">Kuryer va Chek ma'lumotlari</div>
                  {activeOrder.courierName && (
                    <div className="flex justify-between">
                      <span className="text-[#9E9382]">Kuryer</span>
                      <span className="text-[#FAF6EE]">{activeOrder.courierName}</span>
                    </div>
                  )}
                  {activeOrder.courierPhone && (
                    <div className="flex justify-between">
                      <span className="text-[#9E9382]">Aloqa</span>
                      <a
                        href={`tel:${activeOrder.courierPhone.replace(/\s+/g, '')}`}
                        className="font-mono text-[#E8C96B] flex items-center gap-1"
                      >
                        <Phone className="w-3 h-3" />
                        {activeOrder.courierPhone}
                      </a>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[#9E9382]">To'lov turi</span>
                    <span className="text-[#FAF6EE]">{activeOrder.payment}</span>
                  </div>
                  <div className="flex justify-between font-semibold pt-1.5 border-t border-[#272119]">
                    <span className="text-[#FAF6EE]">Jami to'lov</span>
                    <span className="font-mono text-[#E8C96B] tabular-nums">
                      {formatSom(activeOrder.total)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-[#9E9382]">
              Hozircha buyurtma topilmadi. Yuqoridagi qidiruv orqali buyurtma raqamini (masalan,
              ORD-1008) tekshirishingiz mumkin.
            </div>
          )}
        </div>
      </div>

      {/* Order History List */}
      <div className="space-y-4">
        <h3 className="font-display text-2xl font-semibold text-[#FAF6EE]">
          Buyurtmalar tarixi ({orders.length})
        </h3>
        {orders.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#14120F] border border-[#28221A] text-center text-sm text-[#9E9382]">
            Siz hali buyurtma bermagansiz. Katalogdan sevimli atiringizni tanlang.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {orders.map((order) => (
              <div
                key={order.orderId}
                onClick={() => setLookedUpOrder(order)}
                className="cursor-pointer p-5 rounded-2xl bg-[#14120F] border border-[#28221A] hover:border-[#D4AF37]/50 transition-colors space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#E8C96B]">
                      #{order.orderId}
                    </span>
                    <span className="text-[#6E6558]" aria-hidden="true">·</span>
                    <span className={`text-xs font-medium ${STATUS_LABELS[order.status].tone}`}>
                      {STATUS_LABELS[order.status].text}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-[#9E9382] tabular-nums">
                    {new Date(order.createdAt).toLocaleDateString('uz-UZ')}
                  </span>
                </div>

                <div className="space-y-1 text-xs text-[#BFB5A4]">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between gap-2">
                      <span className="truncate">
                        {item.name} × {item.qty}
                      </span>
                      <span className="font-mono text-[#FAF6EE] shrink-0 tabular-nums">
                        {formatSom(item.price * item.qty)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-2.5 border-t border-[#231D15] flex items-center justify-between">
                  <div className="font-mono text-sm font-semibold text-[#E8C96B] tabular-nums">
                    {formatSom(order.total)}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onReorder(order);
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-[#1D1913] border border-[#332B1F] text-xs font-medium text-[#FAF6EE] hover:border-[#D4AF37] flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Qayta buyurtma</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

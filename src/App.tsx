import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Compass,
  Gift,
  LayoutGrid,
  Lock,
  MapPin,
  Package,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { AdminDashboard, type AdminSessionInfo } from './components/AdminDashboard';
import { AnnurLogo } from './components/AnnurLogo';
import { BranchesView } from './components/BranchesView';
import { CartDrawer, type CartEntry } from './components/CartDrawer';
import { OccasionsView } from './components/OccasionsView';
import { OrdersTrackerView } from './components/OrdersTrackerView';
import { PerfumeCard } from './components/PerfumeCard';
import { PerfumeDetailModal } from './components/PerfumeDetailModal';
import type {
  BranchItem,
  CategoryItem,
  OrderRecord,
  PerfumeItem,
  StoreSettings,
  VariantGroup,
} from './types/perfume';
import { formatSom, minGramsForGroup } from './types/perfume';

type ActiveTab = 'catalog' | 'occasions' | 'branches' | 'orders' | 'admin';

interface BootstrapResponse {
  settings: StoreSettings;
  branches: BranchItem[];
  categories: CategoryItem[];
  perfumes: PerfumeItem[];
  orders: OrderRecord[];
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    window.location.hash === '#admin' ? 'admin' : 'catalog'
  );
  const [loading, setLoading] = useState(true);
  const [sseConnected, setSseConnected] = useState(false);

  // Admin state: strictly hidden from normal customers unless Telegram ID verified or opened via #admin / lock
  const [adminSession, setAdminSession] = useState<AdminSessionInfo | null>(null);
  const [telegramAutoId, setTelegramAutoId] = useState<string>('');
  const [adminLiveSignal, setAdminLiveSignal] = useState(0);

  const [settings, setSettings] = useState<StoreSettings>({
    shopName: 'ANNUR PARFUME',
    heroTitle: 'Asl fransuz va sharqona atirlar — aniq tarozida gramm bilan',
    heroSubtitle:
      "Barcha iforlar alyuminiy katta kanistrlardan surtiladigan (2 gr dan) va sepiladigan (5 gr dan) ko'rinishida xohlagan grammingizda quyib beriladi.",
    promoBannerText:
      "200 000 so'mdan xarid qiling — 2 gr eksklyuziv probnik atir sovg'aga qo'shiladi!",
    freeSampleThreshold: 200000,
    deliveryFee: 20000,
    freeDeliveryFrom: 250000,
    minOrder: 40000,
    cardInfo: '',
    phone: '+998 90 123 00 00',
    hours: '09:00 – 22:00',
  });
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [perfumes, setPerfumes] = useState<PerfumeItem[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);

  const [customerProfile, setCustomerProfile] = useState(() => {
    const tgWebApp = (
      window as unknown as {
        Telegram?: {
          WebApp?: {
            ready?: () => void;
            expand?: () => void;
            initData?: string;
            initDataUnsafe?: { user?: { id?: number; first_name?: string; last_name?: string } };
          };
        };
      }
    ).Telegram?.WebApp;

    if (tgWebApp) {
      tgWebApp.ready?.();
      tgWebApp.expand?.();
    }

    const u = tgWebApp?.initDataUnsafe?.user;
    if (u?.id) {
      return {
        customerId: `tg_${u.id}`,
        name: [u.first_name, u.last_name].filter(Boolean).join(' ') || 'Mijoz',
        phone: '',
        address: '',
        preferredBranchId: 1,
      };
    }

    return {
      customerId: 'cust_demo_01',
      name: 'Sardorbek Alimov',
      phone: '+998 90 455 12 34',
      address: "Samarqand sh., Mirzo Ulug'bek ko'chasi 42",
      preferredBranchId: 3,
    };
  });

  // Catalog filters
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('Hammasi');

  // Cart & Modals (gram-only entries)
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<{
    item: PerfumeItem;
    initialGroup?: VariantGroup;
    initialGrams?: number;
  } | null>(null);

  // Support #admin hash navigation
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === '#admin') setActiveTab('admin');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Auto-check Telegram Mini App user ID against .env ADMIN_ID & registered sub-admins
  useEffect(() => {
    const tgWebApp = (
      window as unknown as {
        Telegram?: {
          WebApp?: {
            initData?: string;
            initDataUnsafe?: { user?: { id?: number } };
          };
        };
      }
    ).Telegram?.WebApp;

    const tgUserId = tgWebApp?.initDataUnsafe?.user?.id
      ? String(tgWebApp.initDataUnsafe.user.id)
      : '';
    if (!tgUserId && !tgWebApp?.initData) return;

    if (tgUserId) setTelegramAutoId(tgUserId);

    fetch('/api/admin/telegram-check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        initData: tgWebApp?.initData || '',
        telegramId: tgUserId,
      }),
    })
      .then((r) => r.json())
      .then((res) => {
        if (res.authorized && res.token) {
          setAdminSession({
            token: res.token,
            role: res.role,
            telegramId: res.telegramId,
            name: res.name,
            permissions: res.permissions,
          });
        }
      })
      .catch(() => {
        // non-admin visitor
      });
  }, []);

  const loadStoreData = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/bootstrap?customerId=${encodeURIComponent(customerProfile.customerId)}`
      );
      const data = (await res.json()) as BootstrapResponse;
      setSettings(data.settings);
      setBranches(data.branches);
      setCategories(data.categories);
      setPerfumes(data.perfumes);
      setOrders(data.orders);
    } finally {
      setLoading(false);
    }
  }, [customerProfile.customerId]);

  useEffect(() => {
    loadStoreData();
  }, [loadStoreData]);

  // Real-time SSE connection for live order & RBAC permission updates
  useEffect(() => {
    const evSource = new EventSource('/api/events');

    evSource.addEventListener('connected', () => {
      setSseConnected(true);
    });

    evSource.addEventListener('order:created', (e) => {
      try {
        const order = JSON.parse((e as MessageEvent).data) as OrderRecord;
        setAdminLiveSignal((n) => n + 1);
        if (order.customerId === customerProfile.customerId) {
          setOrders((prev) => {
            if (prev.some((o) => o.orderId === order.orderId)) return prev;
            return [order, ...prev];
          });
        }
      } catch {
        // ignore
      }
    });

    evSource.addEventListener('order:updated', (e) => {
      try {
        const updated = JSON.parse((e as MessageEvent).data) as OrderRecord;
        setAdminLiveSignal((n) => n + 1);
        setOrders((prev) => {
          const exists = prev.some((o) => o.orderId === updated.orderId);
          if (!exists) return prev;
          return prev.map((o) => (o.orderId === updated.orderId ? updated : o));
        });
      } catch {
        // ignore
      }
    });

    evSource.addEventListener('permission:requested', () => {
      setAdminLiveSignal((n) => n + 1);
    });

    evSource.addEventListener('permission:resolved', () => {
      setAdminLiveSignal((n) => n + 1);
    });

    evSource.onerror = () => {
      setSseConnected(false);
    };

    return () => {
      evSource.close();
    };
  }, [customerProfile.customerId]);

  const handleAddToCart = (item: PerfumeItem, group: VariantGroup, grams: number, qty = 1) => {
    const safeGrams = Math.max(minGramsForGroup(group), Math.round(grams));
    setCart((prev) => {
      const idx = prev.findIndex(
        (c) => c.perfumeId === item.id && c.group === group && c.grams === safeGrams
      );
      if (idx !== -1) {
        return prev.map((c, i) => (i === idx ? { ...c, qty: c.qty + qty } : c));
      }
      return [...prev, { perfumeId: item.id, group, grams: safeGrams, qty }];
    });
  };

  const handleFastBuy = (item: PerfumeItem, group: VariantGroup, grams: number, qty = 1) => {
    handleAddToCart(item, group, grams, qty);
    setCartOpen(true);
  };

  const handleUpdateQty = (
    perfumeId: string,
    group: VariantGroup,
    grams: number,
    delta: number
  ) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.perfumeId === perfumeId && c.group === group && c.grams === grams
            ? { ...c, qty: c.qty + delta }
            : c
        )
        .filter((c) => c.qty > 0)
    );
  };

  const handleRemoveFromCart = (perfumeId: string, group: VariantGroup, grams: number) => {
    setCart((prev) =>
      prev.filter((c) => !(c.perfumeId === perfumeId && c.group === group && c.grams === grams))
    );
  };

  const handleOrderCreated = (
    order: OrderRecord,
    profilePatch: { name: string; phone: string; address: string; preferredBranchId?: number }
  ) => {
    setCustomerProfile((prev) => ({ ...prev, ...profilePatch }));
    setOrders((prev) => [order, ...prev.filter((o) => o.orderId !== order.orderId)]);
    setCart([]);
    setActiveTab('orders');
  };

  const handleLookupOrder = async (orderId: string): Promise<OrderRecord | null> => {
    const res = await fetch(`/api/orders?orderId=${encodeURIComponent(orderId)}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.order || null;
  };

  const handleReorder = (order: OrderRecord) => {
    for (const line of order.items) {
      const item = perfumes.find((p) => p.id === line.perfumeId);
      if (item && item.available) {
        handleAddToCart(item, line.group || 'surtiladigan', line.grams || 3, line.qty);
      }
    }
    setCartOpen(true);
  };

  const filteredPerfumes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return perfumes.filter((p) => {
      if (activeCategory !== 'Hammasi' && p.category !== activeCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.top.toLowerCase().includes(q) ||
        p.heart.toLowerCase().includes(q) ||
        p.base.toLowerCase().includes(q)
      );
    });
  }, [perfumes, activeCategory, searchQuery]);

  const cartCount = cart.reduce((s, c) => s + c.qty, 0);

  // Admin link appears ONLY if current Telegram WebApp session is already verified as an admin
  const desktopNavItems = [
    { id: 'catalog', label: 'Katalog' },
    { id: 'occasions', label: 'Tadbirga tanlov' },
    { id: 'branches', label: 'Filiallar va Xarita' },
    { id: 'orders', label: 'Buyurtmalar' },
    ...(adminSession ? [{ id: 'admin', label: 'Boshqaruv' }] : []),
  ];

  return (
    <div className="min-h-screen bg-[#0B0A08] text-[#F6F1E7] pb-24 md:pb-12">
      {/* Top Marketing Conversion Strip */}
      {settings.promoBannerText && (
        <div className="bg-[#18130B] border-b border-[#2D2313] px-4 py-2 text-center text-xs text-[#F4E29C] flex items-center justify-center gap-2">
          <Gift className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
          <span>{settings.promoBannerText}</span>
        </div>
      )}

      {/* Top Bar: 3 zones, single row */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#0B0A08]/92 backdrop-blur-md border-b border-[#241E16]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus:outline-none"
          >
            <AnnurLogo size={30} />
            <span className="font-display text-xl sm:text-2xl font-semibold tracking-wide text-[#E8C96B]">
              {settings.shopName || 'ANNUR PARFUME'}
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#BFB5A4]">
            {desktopNavItems.map((nav) => {
              const active = activeTab === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveTab(nav.id as ActiveTab)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'text-[#E8C96B] border-[#D4AF37]'
                      : 'border-transparent hover:text-[#FAF6EE]'
                  }`}
                >
                  {nav.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0A08] text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors tabular-nums"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Savat · {cartCount}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-10">
        {activeTab === 'catalog' && (
          <>
            {/* Editorial Luxury Hero (Editable from Admin Panel) */}
            <section className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden bg-[#14120F] border border-[#28221A] items-stretch">
              <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <p className="text-xs font-medium tracking-wide text-[#D4AF37]">
                    Samarqand · Jizzax · Navoiy · Xorazm
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#FAF6EE] leading-[1.08] text-balance">
                    {settings.heroTitle}
                  </h1>
                  <p className="text-sm sm:text-base text-[#BFB5A4] leading-relaxed max-w-xl">
                    {settings.heroSubtitle}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="#catalog-grid"
                    className="min-h-[46px] px-6 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0A08] font-semibold text-sm flex items-center justify-center transition-colors whitespace-nowrap"
                  >
                    Atirlarni ko'rish
                  </a>
                  <button
                    type="button"
                    onClick={() => setActiveTab('occasions')}
                    className="min-h-[46px] px-5 py-3 rounded-xl border border-[#352C20] hover:border-[#D4AF37] text-[#E8C96B] font-medium text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Compass className="w-4 h-4" />
                    <span>Tadbirga mos atirlar</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#241E16] text-xs">
                  <div>
                    <div className="font-mono text-base sm:text-lg font-semibold text-[#E8C96B] tabular-nums">
                      8 ta
                    </div>
                    <div className="text-[#9E9382]">Rasmiy filial</div>
                  </div>
                  <div>
                    <div className="font-mono text-base sm:text-lg font-semibold text-[#FAF6EE] tabular-nums">
                      {formatSom(settings.freeDeliveryFrom)}
                    </div>
                    <div className="text-[#9E9382]">dan bepul yetkazish</div>
                  </div>
                  <div>
                    <div className="font-mono text-base sm:text-lg font-semibold text-[#FAF6EE] tabular-nums">
                      2 gr / 5 gr+
                    </div>
                    <div className="text-[#9E9382]">Xohlagan grammda</div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 relative min-h-[240px] lg:min-h-[420px] bg-[#0E0C0A]">
                <img
                  src="/src/assets/images/hero_annur_boutique_1795892408838.jpg"
                  alt="ANNUR PARFUME butiki"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#14120F]/70 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#14120F]/60 lg:via-transparent lg:to-transparent pointer-events-none" />
              </div>
            </section>

            {/* Filter & Search Toolbar */}
            <section id="catalog-grid" className="space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                  {['Hammasi', ...categories.map((c) => c.name)].map((cat) => {
                    const active = activeCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setActiveCategory(cat)}
                        className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors border ${
                          active
                            ? 'bg-[#D4AF37] text-[#0B0A08] border-[#D4AF37] font-semibold'
                            : 'bg-[#14120F] text-[#BFB5A4] border-[#28221A] hover:text-[#FAF6EE]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>

                <div className="relative sm:w-72">
                  <Search className="w-4 h-4 text-[#8D8272] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Atir, brend, kod (A34)..."
                    className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-[#14120F] border border-[#28221A] text-xs text-[#FAF6EE] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div
                      key={n}
                      className="h-[420px] rounded-2xl bg-[#14120F] border border-[#28221A] animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredPerfumes.length === 0 ? (
                <div className="p-12 rounded-2xl bg-[#14120F] border border-[#28221A] text-center space-y-3">
                  <p className="text-base font-medium text-[#FAF6EE]">
                    Qidiruv bo'yicha atir topilmadi
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setActiveCategory('Hammasi');
                    }}
                    className="min-h-[40px] px-4 rounded-xl bg-[#D4AF37] text-[#0B0A08] text-xs font-semibold"
                  >
                    Barcha atirlarni ko'rsatish
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                  {filteredPerfumes.map((item) => (
                    <PerfumeCard
                      key={item.id}
                      item={item}
                      onAddToCart={(p, g, gr) => handleAddToCart(p, g, gr, 1)}
                      onOpenDetail={(p, initialGroup, initialGrams) =>
                        setDetailTarget({ item: p, initialGroup, initialGrams })
                      }
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === 'occasions' && (
          <OccasionsView
            perfumes={perfumes}
            onAddToCart={(p, g, gr) => handleAddToCart(p, g, gr, 1)}
            onOpenDetail={(p, initialGroup, initialGrams) =>
              setDetailTarget({ item: p, initialGroup, initialGrams })
            }
          />
        )}

        {activeTab === 'branches' && (
          <BranchesView
            branches={branches}
            preferredBranchId={customerProfile.preferredBranchId}
            onSelectPreferredBranch={(id) =>
              setCustomerProfile((prev) => ({ ...prev, preferredBranchId: id }))
            }
          />
        )}

        {activeTab === 'orders' && (
          <OrdersTrackerView
            orders={orders}
            branches={branches}
            sseConnected={sseConnected}
            customerProfile={customerProfile}
            onSaveProfile={(patch) => setCustomerProfile((prev) => ({ ...prev, ...patch }))}
            onLookupOrder={handleLookupOrder}
            onReorder={handleReorder}
          />
        )}

        {activeTab === 'admin' && (
          <AdminDashboard
            initialSession={adminSession}
            telegramAutoId={telegramAutoId}
            liveSignal={adminLiveSignal}
            onCatalogMutated={loadStoreData}
            onSessionChange={(next) => setAdminSession(next)}
          />
        )}
      </main>

      {/* Subtle Footer with hidden Admin Lock for authorized staff */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 mt-12 pt-6 border-t border-[#201B14] flex flex-wrap items-center justify-between gap-4 text-xs text-[#7D7364]">
        <span>
          {settings.shopName} · {settings.hours} · {settings.phone}
        </span>
        <button
          type="button"
          onClick={() => setActiveTab('admin')}
          aria-label="Xodimlar kirishi"
          className="inline-flex items-center gap-1.5 text-[#5E564B] hover:text-[#D4AF37] transition-colors"
        >
          <Lock className="w-3 h-3" />
          <span>Boshqaruv</span>
        </button>
      </footer>

      {/* Mobile Fixed Thumb-Zone Bottom Navigation Bar (4 customer tabs — Admin hidden) */}
      <nav
        aria-label="Asosiy menyu"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#0E0C09]/95 backdrop-blur-md border-t border-[#262018] grid grid-cols-4 items-center"
      >
        {[
          { id: 'catalog', label: 'Katalog', icon: LayoutGrid },
          { id: 'occasions', label: 'Tanlov', icon: Compass },
          { id: 'branches', label: 'Filiallar', icon: MapPin },
          { id: 'orders', label: 'Kabinet', icon: Package },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as ActiveTab)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? 'text-[#D4AF37]' : 'text-[#8D8272] hover:text-[#FAF6EE]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Drawers */}
      <PerfumeDetailModal
        item={detailTarget?.item || null}
        initialGroup={detailTarget?.initialGroup}
        initialGrams={detailTarget?.initialGrams}
        onClose={() => setDetailTarget(null)}
        onAddToCart={handleAddToCart}
        onFastBuy={handleFastBuy}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        perfumes={perfumes}
        branches={branches}
        settings={settings}
        customerProfile={customerProfile}
        onAddSuggestion={(p, g, gr) => handleAddToCart(p, g, gr, 1)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveFromCart}
        onOrderCreated={handleOrderCreated}
      />
    </div>
  );
}

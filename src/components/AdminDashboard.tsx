import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Check,
  Database,
  Download,
  Edit3,
  FileSpreadsheet,
  HardDrive,
  ImagePlus,
  Loader2,
  Lock,
  LogOut,
  Megaphone,
  Package,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AdminPermission,
  AdminRole,
  AnalyticsSummary,
  CategoryItem,
  CustomerRecord,
  OrderRecord,
  OrderStatus,
  PerfumeItem,
  PermissionRequestRecord,
  StorageStats,
  StoreSettings,
  SubAdminRecord,
  TelegramLogEntry,
} from '../types/perfume';
import { OCCASION_TAGS, PERMISSION_LABELS, formatSom } from '../types/perfume';

export interface AdminSessionInfo {
  token: string;
  role: AdminRole;
  telegramId: string;
  name: string;
  permissions: Record<AdminPermission, boolean>;
}

interface AdminDashboardProps {
  initialSession?: AdminSessionInfo | null;
  telegramAutoId?: string;
  liveSignal?: number;
  onCatalogMutated: () => void;
  onSessionChange?: (session: AdminSessionInfo | null) => void;
}

type AdminSection =
  | 'analytics'
  | 'orders'
  | 'products'
  | 'customers'
  | 'marketing'
  | 'admins'
  | 'storage';

interface AdminOverviewData {
  me: {
    role: AdminRole;
    telegramId: string;
    name: string;
    permissions: Record<AdminPermission, boolean>;
  };
  analytics: AnalyticsSummary;
  storage: StorageStats;
  orders: OrderRecord[];
  customers: CustomerRecord[];
  perfumes: PerfumeItem[];
  categories: CategoryItem[];
  settings: StoreSettings;
  subAdmins: SubAdminRecord[];
  permissionRequests: PermissionRequestRecord[];
  telegramLogs: TelegramLogEntry[];
}

const ALL_PERMISSIONS = Object.keys(PERMISSION_LABELS) as AdminPermission[];

const EMPTY_FORM = {
  id: '',
  code: '',
  name: '',
  brand: '',
  category: 'Erkaklar atirlari',
  country: '',
  gramPrice: 20000,
  r2: 40000,
  r3: 60000,
  r7: 135000,
  s5: 100000,
  s10: 190000,
  s30: 520000,
  occasions: [] as string[],
  top: '',
  heart: '',
  base: '',
  description: '',
  photo: '/src/assets/images/perfume_oud_noir_1795892407775.jpg',
  available: true,
};

async function compressImageToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Rasm faylini o'qib bo'lmadi."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Noto'g'ri rasm formati."));
      img.onload = () => {
        const maxSide = 900;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width > height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function AdminDashboard({
  initialSession,
  telegramAutoId,
  liveSignal,
  onCatalogMutated,
  onSessionChange,
}: AdminDashboardProps) {
  const [session, setSession] = useState<AdminSessionInfo | null>(initialSession || null);
  const [authStatus, setAuthStatus] = useState<{
    checked: boolean;
    hasEnvAdmins: boolean;
    hasOwnerTelegram: boolean;
    hasPasscode: boolean;
  }>({ checked: false, hasEnvAdmins: false, hasOwnerTelegram: false, hasPasscode: true });

  const [telegramIdInput, setTelegramIdInput] = useState(telegramAutoId || '');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [section, setSection] = useState<AdminSection>('analytics');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);

  const [actionBanner, setActionBanner] = useState('');
  const [deniedPermission, setDeniedPermission] = useState<AdminPermission | null>(null);
  const [requestingPerm, setRequestingPerm] = useState(false);

  // Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [productForm, setProductForm] = useState(EMPTY_FORM);
  const [productSearch, setProductSearch] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoUploadError, setPhotoUploadError] = useState('');

  // Excel import state
  const [importCat, setImportCat] = useState('Unisex atirlar');
  const [importing, setImporting] = useState(false);

  // Customer search
  const [customerSearch, setCustomerSearch] = useState('');

  // Settings & Marketing draft
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings | null>(null);

  // Sub-Admin creation state
  const [newSubTgId, setNewSubTgId] = useState('');
  const [newSubName, setNewSubName] = useState('');
  const [newSubPerms, setNewSubPerms] = useState<Record<AdminPermission, boolean>>({
    manage_orders: true,
    manage_products: true,
    manage_prices: false,
    manage_hero: false,
    manage_excel: false,
    manage_customers: true,
    manage_settings: false,
    manage_admins: false,
  });

  useEffect(() => {
    if (initialSession) {
      setSession(initialSession);
    }
  }, [initialSession]);

  useEffect(() => {
    if (telegramAutoId && !telegramIdInput) {
      setTelegramIdInput(telegramAutoId);
    }
  }, [telegramAutoId, telegramIdInput]);

  useEffect(() => {
    fetch('/api/admin/auth-status')
      .then((r) => r.json())
      .then((s) =>
        setAuthStatus({
          checked: true,
          hasEnvAdmins: Boolean(s.hasEnvAdmins),
          hasOwnerTelegram: Boolean(s.hasOwnerTelegram),
          hasPasscode: Boolean(s.hasPasscode),
        })
      )
      .catch(() =>
        setAuthStatus({
          checked: true,
          hasEnvAdmins: false,
          hasOwnerTelegram: false,
          hasPasscode: false,
        })
      );
  }, []);

  const updateSession = (next: AdminSessionInfo | null) => {
    setSession(next);
    onSessionChange?.(next);
  };

  const loadOverview = useCallback(
    async (activeToken: string) => {
      if (!activeToken) return;
      setLoading(true);
      try {
        const res = await fetch('/api/admin/overview', {
          headers: { Authorization: `Bearer ${activeToken}` },
        });
        if (!res.ok) {
          updateSession(null);
          return;
        }
        const json = (await res.json()) as AdminOverviewData;
        if (!json || !json.me || !json.analytics) {
          updateSession(null);
          return;
        }
        setData(json);
        setSettingsDraft(json.settings);
        setSession((prev) =>
          prev
            ? { ...prev, role: json.me.role, name: json.me.name, permissions: json.me.permissions }
            : prev
        );
        if (json.categories?.[0]) {
          setImportCat((prev) => prev || json.categories[0].name);
        }
      } catch {
        updateSession(null);
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    if (session?.token) {
      loadOverview(session.token);
    }
  }, [session?.token, liveSignal, loadOverview]);

  const handlePermissionDeniedResponse = (json: {
    error?: string;
    code?: string;
    permission?: AdminPermission;
  }) => {
    setActionBanner(json.error || "Ruxsat yo'q!");
    if (json.code === 'PERMISSION_DENIED' && json.permission) {
      setDeniedPermission(json.permission);
    } else {
      setDeniedPermission(null);
    }
  };

  const handleRequestPermission = async (perm: AdminPermission) => {
    if (!session?.token) return;
    setRequestingPerm(true);
    try {
      const res = await fetch('/api/admin/permission-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({ permission: perm }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "So'rov yuborilmadi.");
      setDeniedPermission(null);
      setActionBanner(
        `So'rov yuborildi! Asosiy adminga Telegram bot orqali xabar jo'natildi (${PERMISSION_LABELS[perm]}).`
      );
      await loadOverview(session.token);
    } catch (err) {
      setActionBanner((err as Error).message);
    } finally {
      setRequestingPerm(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const needsBootstrap = !authStatus.hasOwnerTelegram;
      const endpoint = needsBootstrap ? '/api/admin/bootstrap' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telegramId: telegramIdInput.trim(),
          passcode: passcodeInput.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Kirishda xatolik.');
      updateSession({
        token: json.token,
        role: json.role,
        telegramId: json.telegramId,
        name: json.name,
        permissions: json.permissions,
      });
      setPasscodeInput('');
      setAuthStatus((prev) => ({ ...prev, hasOwnerTelegram: true, hasPasscode: true }));
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleDownloadReportXlsx = async () => {
    if (!session) return;
    const res = await fetch('/api/admin/reports/export.xlsx', {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      handlePermissionDeniedResponse(json);
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `annur_hisobot_${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadOrdersCsv = () => {
    if (!data) return;
    const headers = ['OrderID', 'Sana', 'Mijoz', 'Telefon', 'Turi', 'Manzil', 'Tolov', 'Jami', 'Holat'];
    const rows = data.orders.map((o) => [
      o.orderId,
      new Date(o.createdAt).toLocaleString('uz-UZ'),
      o.clientName,
      o.phone,
      o.deliveryType,
      o.address.replace(/,/g, ' '),
      o.payment,
      o.total,
      o.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `annur_buyurtmalar_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExcelUpload = async (file: File) => {
    if (!session) return;
    setImporting(true);
    setActionBanner('');
    setDeniedPermission(null);
    try {
      const buf = await file.arrayBuffer();
      const res = await fetch(
        `/api/admin/excel/import?defaultCategory=${encodeURIComponent(importCat)}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.token}`,
            'Content-Type': 'application/octet-stream',
          },
          body: buf,
        }
      );
      const json = await res.json();
      if (!res.ok) {
        handlePermissionDeniedResponse(json);
        return;
      }
      setActionBanner(
        `Excel import yakunlandi: ${json.created} ta yangi atir qo'shildi, ${json.updated} ta yangilandi.`
      );
      await loadOverview(session.token);
      onCatalogMutated();
    } catch (err) {
      setActionBanner((err as Error).message);
    } finally {
      setImporting(false);
    }
  };

  const handleImageFileSelect = async (file: File) => {
    if (!session) return;
    setUploadingPhoto(true);
    setPhotoUploadError('');
    try {
      const compressedBase64 = await compressImageToBase64(file);
      const res = await fetch('/api/admin/upload-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({ image: compressedBase64 }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Rasmni yuklab bo‘lmadi.');
      }
      setProductForm((prev) => ({ ...prev, photo: json.url }));
    } catch (err) {
      setPhotoUploadError((err as Error).message);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSavePerfume = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setDeniedPermission(null);

    const payload = {
      code: productForm.code,
      name: productForm.name,
      brand: productForm.brand,
      category: productForm.category,
      country: productForm.country,
      gramPrice: Number(productForm.gramPrice) || 0,
      vp: {
        r2: Number(productForm.r2) || 0,
        r3: Number(productForm.r3) || 0,
        r7: Number(productForm.r7) || 0,
        s5: Number(productForm.s5) || 0,
        s10: Number(productForm.s10) || 0,
        s30: Number(productForm.s30) || 0,
      },
      occasions: productForm.occasions,
      top: productForm.top,
      heart: productForm.heart,
      base: productForm.base,
      description: productForm.description,
      photo: productForm.photo,
      available: productForm.available,
    };

    const isEdit = Boolean(productForm.id);
    const res = await fetch(
      isEdit ? `/api/admin/perfumes/${productForm.id}` : '/api/admin/perfumes',
      {
        method: isEdit ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json();
    if (!res.ok) {
      handlePermissionDeniedResponse(json);
      return;
    }
    setProductModalOpen(false);
    setActionBanner(isEdit ? 'Mahsulot yangilandi.' : "Yangi atir katalogga qo'shildi.");
    await loadOverview(session.token);
    onCatalogMutated();
  };

  const handleDeletePerfume = async (id: string) => {
    if (!session) return;
    const res = await fetch(`/api/admin/perfumes/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${session.token}` },
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      handlePermissionDeniedResponse(json);
      return;
    }
    await loadOverview(session.token);
    onCatalogMutated();
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    if (!session) return;
    const res = await fetch(`/api/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify({
        status,
        courierName: status === 'on_the_way' ? 'Azizbek (Kuryer)' : undefined,
        etaMinutes: status === 'on_the_way' ? 25 : status === 'delivered' ? 0 : undefined,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      handlePermissionDeniedResponse(json);
      return;
    }
    await loadOverview(session.token);
    setActionBanner(`Buyurtma #${orderId} holati yangilandi va mijozga jonli uzatildi.`);
  };

  const handleCompactStorage = async () => {
    if (!session) return;
    const res = await fetch('/api/admin/storage/compact', {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.token}` },
    });
    const json = await res.json();
    if (!res.ok) {
      handlePermissionDeniedResponse(json);
      return;
    }
    setActionBanner(
      `Baza optimallashtirildi: ${json.trimmedDescriptions} ta tavsif va ${json.prunedTimelines} ta tarix ixchamlashtirildi.`
    );
    await loadOverview(session.token);
  };

  const handleSaveSettings = async (e: React.FormEvent, scope: 'hero' | 'delivery') => {
    e.preventDefault();
    if (!settingsDraft || !session) return;
    setDeniedPermission(null);

    const payload =
      scope === 'hero'
        ? {
            heroTitle: settingsDraft.heroTitle,
            heroSubtitle: settingsDraft.heroSubtitle,
            promoBannerText: settingsDraft.promoBannerText,
            freeSampleThreshold: Number(settingsDraft.freeSampleThreshold) || 0,
          }
        : {
            shopName: settingsDraft.shopName,
            deliveryFee: Number(settingsDraft.deliveryFee) || 0,
            freeDeliveryFrom: Number(settingsDraft.freeDeliveryFrom) || 0,
            minOrder: Number(settingsDraft.minOrder) || 0,
            cardInfo: settingsDraft.cardInfo,
            phone: settingsDraft.phone,
            hours: settingsDraft.hours,
          };

    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      handlePermissionDeniedResponse(json);
      return;
    }
    setActionBanner(
      scope === 'hero'
        ? 'Kirish sarlavhasi va marketing aksiyalari yangilandi.'
        : "Yetkazib berish va to'lov sozlamalari saqlandi."
    );
    await loadOverview(session.token);
    onCatalogMutated();
  };

  const handleCreateSubAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    const res = await fetch('/api/admin/subadmins', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify({
        telegramId: newSubTgId.trim(),
        name: newSubName.trim(),
        permissions: newSubPerms,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      handlePermissionDeniedResponse(json);
      return;
    }
    setNewSubTgId('');
    setNewSubName('');
    setActionBanner(`Kichkina admin "${json.subAdmin.name}" ro'yxatga qo'shildi.`);
    await loadOverview(session.token);
  };

  const handleToggleSubAdminPerm = async (sub: SubAdminRecord, perm: AdminPermission) => {
    if (!session) return;
    const nextVal = !sub.permissions[perm];
    const res = await fetch(`/api/admin/subadmins/${sub.telegramId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify({
        permissions: { ...sub.permissions, [perm]: nextVal },
      }),
    });
    if (res.ok) {
      await loadOverview(session.token);
    }
  };

  const handleDeleteSubAdmin = async (telegramId: string) => {
    if (!session) return;
    const res = await fetch(`/api/admin/subadmins/${telegramId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${session.token}` },
    });
    if (res.ok) {
      await loadOverview(session.token);
    }
  };

  const handleResolveRequest = async (id: string, decision: 'approved' | 'rejected') => {
    if (!session) return;
    const res = await fetch(`/api/admin/permission-requests/${id}/resolve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify({ decision }),
    });
    if (res.ok) {
      setActionBanner(
        decision === 'approved' ? "Ruxsat berildi va admin huquqi yangilandi." : "So'rov rad etildi."
      );
      await loadOverview(session.token);
    }
  };

  // Auth Gate (Protected by Telegram ID + optional passcode)
  if (!session) {
    const needsBootstrap = !authStatus.hasOwnerTelegram;
    return (
      <div className="max-w-md mx-auto my-8 p-6 sm:p-8 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#FAF6EE]">
              {!authStatus.checked
                ? 'Tekshirilmoqda...'
                : needsBootstrap
                ? 'Asosiy Adminni Sozlash'
                : 'Himoyalangan Admin Kirish'}
            </h2>
            <p className="text-xs text-[#9E9382]">
              {needsBootstrap
                ? 'Telegram ID va parolingizni kiriting'
                : 'Faqat .env (ADMIN_ID) yoki tasdiqlangan kichkina adminlar kira oladi'}
            </p>
          </div>
        </div>

        <form onSubmit={handleAuthSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs text-[#A39887] mb-1">Telegram ID raqamingiz</label>
            <input
              type="text"
              required
              inputMode="numeric"
              value={telegramIdInput}
              onChange={(e) => setTelegramIdInput(e.target.value)}
              placeholder="Masalan: 123456789"
              className="w-full min-h-[44px] px-4 rounded-xl bg-[#1B1712] border border-[#2F281E] text-sm font-mono text-[#FAF6EE] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          {(authStatus.hasPasscode || needsBootstrap) && (
            <div>
              <label className="block text-xs text-[#A39887] mb-1">
                {needsBootstrap ? 'Yangi admin paroli (min 4 belgi)' : 'Admin paroli'}
              </label>
              <input
                type="password"
                required
                minLength={4}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="••••••"
                className="w-full min-h-[44px] px-4 rounded-xl bg-[#1B1712] border border-[#2F281E] text-sm text-[#FAF6EE] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          )}

          {authError && (
            <p className="text-xs text-[#F87171] bg-[#3B1818]/40 border border-[#7F1D1D] px-3 py-2 rounded-xl">
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={authLoading}
            className="w-full min-h-[46px] rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0A08] font-semibold text-sm"
          >
            {authLoading ? 'Tekshirilmoqda...' : needsBootstrap ? 'Saqlash va kirish' : 'Kirish'}
          </button>
        </form>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="py-20 text-center text-sm text-[#9E9382]">
        Admin ma'lumotlari yuklanmoqda...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="py-16 text-center space-y-3">
        <p className="text-sm text-[#9E9382]">Admin sessiyasi yakunlandi yoki ma'lumot topilmadi.</p>
        <button
          type="button"
          onClick={() => updateSession(null)}
          className="min-h-[40px] px-5 rounded-xl bg-[#D4AF37] text-[#0B0A08] text-xs font-semibold"
        >
          Qayta kirish
        </button>
      </div>
    );
  }

  const isSuper = data.me.role === 'super';
  const perms = data.me.permissions;
  const pendingRequests = data.permissionRequests.filter((r) => r.status === 'pending');

  const maxDailyRev = Math.max(1, ...data.analytics.dailyRevenue.map((d) => d.revenue));
  const filteredPerfumes = data.perfumes.filter((p) => {
    const q = productSearch.toLowerCase();
    return (
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.code.toLowerCase().includes(q)
    );
  });
  const filteredCustomers = data.customers.filter((c) => {
    const q = customerSearch.toLowerCase();
    return (
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.city.toLowerCase().includes(q)
    );
  });

  const navItems: { id: AdminSection; label: string; icon: typeof BarChart3; hidden?: boolean }[] = [
    { id: 'analytics', label: 'Statistika', icon: BarChart3 },
    { id: 'orders', label: `Buyurtmalar (${data.analytics.activeOrders})`, icon: Package },
    { id: 'products', label: `Atirlar & Excel (${data.perfumes.length})`, icon: FileSpreadsheet },
    { id: 'marketing', label: 'Kirish & Aksiya', icon: Megaphone },
    { id: 'customers', label: `Mijozlar (${data.customers.length})`, icon: Users },
    {
      id: 'admins',
      label: pendingRequests.length > 0 ? `Adminlar (${pendingRequests.length})` : 'Adminlar & Huquqlar',
      icon: ShieldCheck,
      hidden: !isSuper,
    },
    { id: 'storage', label: 'MongoDB 512MB', icon: Database },
  ];

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Sidebar Navigation */}
      <aside className="lg:col-span-3 p-4 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-2 lg:sticky lg:top-20">
        <div className="px-3 py-2 flex items-center justify-between border-b border-[#241F17] mb-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[#D4AF37]">
              {isSuper ? 'Asosiy Admin' : 'Kichkina Admin'} · {data.me.telegramId}
            </div>
            <div className="text-sm font-semibold text-[#FAF6EE] truncate">{data.me.name}</div>
          </div>
          <button
            type="button"
            onClick={() => updateSession(null)}
            title="Chiqish"
            className="min-h-[36px] min-w-[36px] rounded-lg text-[#9E9382] hover:text-[#F87171] flex items-center justify-center shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <div className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {navItems
            .filter((n) => !n.hidden)
            .map((nav) => {
              const Icon = nav.icon;
              const active = section === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setSection(nav.id)}
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap flex items-center gap-2.5 transition-colors shrink-0 ${
                    active
                      ? 'bg-[#D4AF37] text-[#0B0A08] font-semibold'
                      : 'text-[#BFB5A4] hover:bg-[#1C1812] hover:text-[#FAF6EE]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{nav.label}</span>
                </button>
              );
            })}
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="lg:col-span-9 space-y-6">
        {/* Super Admin Live Permission Request Alert Banner */}
        {isSuper && pendingRequests.length > 0 && section !== 'admins' && (
          <div className="p-4 rounded-2xl bg-[#241D11] border border-[#D4AF37] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#FAF6EE]">
              <Bell className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <span>
                <strong>{pendingRequests[0].subAdminName}</strong> ({pendingRequests[0].telegramId}){' '}
                &ldquo;{pendingRequests[0].permissionLabel}&rdquo; uchun ruxsat so'ramoqda!
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSection('admins')}
              className="min-h-[36px] px-3.5 rounded-xl bg-[#D4AF37] text-[#0B0A08] text-xs font-semibold"
            >
              Ko'rib chiqish ({pendingRequests.length})
            </button>
          </div>
        )}

        {/* Action / Permission Denied Banner */}
        {actionBanner && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-3 ${
              deniedPermission
                ? 'bg-[#3B1818]/40 border-[#991B1B] text-[#FCA5A5]'
                : 'bg-[#1A1711] border-[#D4AF37]/50 text-[#F4E29C]'
            }`}
          >
            <div className="flex items-center gap-2">
              {deniedPermission && <AlertTriangle className="w-4 h-4 shrink-0 text-[#F87171]" />}
              <span>{actionBanner}</span>
            </div>
            <div className="flex items-center gap-2">
              {deniedPermission && !isSuper && (
                <button
                  type="button"
                  disabled={requestingPerm}
                  onClick={() => handleRequestPermission(deniedPermission)}
                  className="min-h-[34px] px-3 rounded-lg bg-[#D4AF37] text-[#0B0A08] font-semibold flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {requestingPerm ? 'Yuborilmoqda...' : "Asosiy admindan ruxsat so'rash"}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setActionBanner('');
                  setDeniedPermission(null);
                }}
                className="text-[#9E9382] hover:text-[#FAF6EE]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* 1. ANALYTICS */}
        {section === 'analytics' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-3xl font-semibold text-[#FAF6EE]">
                  Sotuvlar Statistikasi va Hisobot
                </h2>
                <p className="text-xs text-[#9E9382] mt-0.5">
                  Oxirgi 7 kunlik dinamika, gramm formatlar kesimi va eksport
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadOrdersCsv}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#2F281E] bg-[#181511] hover:border-[#D4AF37] text-xs font-medium text-[#FAF6EE] flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>CSV yuklash</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadReportXlsx}
                  className="min-h-[40px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0A08] text-xs font-semibold flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Hisobot Excel (.xlsx)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-[#14120F] border border-[#28221A]">
                <div className="text-xs text-[#9E9382]">Jami tushum</div>
                <div className="font-mono text-lg sm:text-xl font-bold text-[#E8C96B] mt-1 tabular-nums">
                  {formatSom(data.analytics.totalRevenue)}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#14120F] border border-[#28221A]">
                <div className="text-xs text-[#9E9382]">Buyurtmalar</div>
                <div className="font-mono text-lg sm:text-xl font-bold text-[#FAF6EE] mt-1 tabular-nums">
                  {data.analytics.totalOrders} ta
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#14120F] border border-[#28221A]">
                <div className="text-xs text-[#9E9382]">O'rtacha chek</div>
                <div className="font-mono text-lg sm:text-xl font-bold text-[#FAF6EE] mt-1 tabular-nums">
                  {formatSom(data.analytics.avgOrderValue)}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#14120F] border border-[#28221A]">
                <div className="text-xs text-[#9E9382]">Mijozlar bazasi</div>
                <div className="font-mono text-lg sm:text-xl font-bold text-[#FAF6EE] mt-1 tabular-nums">
                  {data.analytics.totalCustomers} nafar
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 p-5 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#FAF6EE]">7 kunlik tushum grafigi</h3>
                  <span className="text-xs text-[#9E9382]">So'm (kunlik)</span>
                </div>
                <div className="h-52 flex items-end justify-between gap-2 pt-4">
                  {data.analytics.dailyRevenue.map((d) => {
                    const pct = Math.max(6, Math.round((d.revenue / maxDailyRev) * 100));
                    return (
                      <div
                        key={d.date}
                        className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                      >
                        <span className="font-mono text-[10px] text-[#E8C96B] tabular-nums">
                          {d.revenue > 0 ? `${Math.round(d.revenue / 1000)}k` : '0'}
                        </span>
                        <div className="w-full max-w-[44px] h-36 bg-[#1C1812] rounded-xl flex items-end overflow-hidden">
                          <div
                            className="w-full bg-gradient-to-t from-[#A67C1E] to-[#E8C96B] rounded-t-lg transition-all duration-300"
                            style={{ height: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-[#9E9382] whitespace-nowrap">{d.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-4 p-5 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-4">
                <h3 className="text-sm font-semibold text-[#FAF6EE]">Sotuv formatlari ulushi</h3>
                <div className="space-y-3">
                  {data.analytics.variantMix.map((v) => {
                    const share = data.analytics.totalRevenue
                      ? Math.round((v.revenue / data.analytics.totalRevenue) * 100)
                      : 0;
                    return (
                      <div key={v.group} className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-[#D9CEBC]">{v.group}</span>
                          <span className="font-mono text-[#E8C96B] tabular-nums">
                            {v.count} dona · {share}%
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#221D15] overflow-hidden">
                          <div className="h-full bg-[#D4AF37]" style={{ width: `${share}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-3">
              <h3 className="text-sm font-semibold text-[#FAF6EE]">Eng ko'p sotilgan atirlar</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#251F17] text-[#9E9382]">
                      <th className="py-2.5 pr-4">Kod</th>
                      <th className="py-2.5 pr-4">Atir nomi</th>
                      <th className="py-2.5 pr-4 text-right">Sotildi</th>
                      <th className="py-2.5 text-right">Tushum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#201B14]">
                    {data.analytics.topPerfumes.map((p) => (
                      <tr key={p.name} className="hover:bg-[#191611]">
                        <td className="py-2.5 pr-4 font-mono text-[#D4AF37]">{p.code}</td>
                        <td className="py-2.5 pr-4 text-[#FAF6EE] font-medium">{p.name}</td>
                        <td className="py-2.5 pr-4 text-right font-mono tabular-nums">{p.units} ta</td>
                        <td className="py-2.5 text-right font-mono text-[#E8C96B] tabular-nums">
                          {formatSom(p.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 2. ORDERS MANAGEMENT */}
        {section === 'orders' && (
          <div className="space-y-4">
            <h2 className="font-display text-3xl font-semibold text-[#FAF6EE]">
              Buyurtmalar va Yetkazib berish boshqaruvi
            </h2>
            <div className="space-y-3">
              {data.orders.map((order) => (
                <div
                  key={order.orderId}
                  className="p-5 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-mono font-bold text-[#E8C96B]">#{order.orderId}</span>
                      <span className="text-[#6E6558]">·</span>
                      <span className="font-semibold text-[#FAF6EE]">{order.clientName}</span>
                      <span className="text-[#6E6558]">·</span>
                      <span className="font-mono text-xs text-[#A39887]">{order.phone}</span>
                    </div>
                    <div className="font-mono text-sm font-bold text-[#E8C96B] tabular-nums">
                      {formatSom(order.total)}
                    </div>
                  </div>

                  <p className="text-xs text-[#BFB5A4]">
                    {order.address} · {order.payment}
                    {order.locationCoords && (
                      <span className="ml-2 font-mono text-[#86EFAC]">
                        GPS: {order.locationCoords.lat.toFixed(4)}, {order.locationCoords.lng.toFixed(4)}
                      </span>
                    )}
                  </p>

                  <div className="text-xs text-[#9E9382]">
                    {order.items.map((i) => `${i.name} × ${i.qty}`).join(' | ')}
                  </div>

                  <div className="pt-2 border-t border-[#221D15] flex flex-wrap items-center gap-2">
                    {(
                      [
                        { k: 'accepted', label: 'Qabul qilindi' },
                        { k: 'preparing', label: 'Tayyorlanmoqda' },
                        { k: 'on_the_way', label: "Yo'lga chiqdi" },
                        { k: 'delivered', label: 'Yetkazildi' },
                        { k: 'cancelled', label: 'Bekor qilish' },
                      ] as { k: OrderStatus; label: string }[]
                    ).map((st) => (
                      <button
                        key={st.k}
                        type="button"
                        onClick={() => handleUpdateOrderStatus(order.orderId, st.k)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-medium border transition-colors ${
                          order.status === st.k
                            ? 'bg-[#D4AF37] text-[#0B0A08] border-[#D4AF37] font-semibold'
                            : 'bg-[#191612] text-[#BFB5A4] border-[#2C251C] hover:border-[#D4AF37]/60'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 3. PRODUCTS + EXCEL */}
        {section === 'products' && (
          <div className="space-y-6">
            <div className="p-5 sm:p-6 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#FAF6EE]">
                    Excel Shablon va Ommaviy Import
                  </h2>
                  <p className="text-xs text-[#A39887] mt-1">
                    Shablon ustunlari: Kod, Nomi, Brend, Kategoriya, <strong>Rasm (Link)</strong>,{' '}
                    <strong>Tadbirlar</strong>, 1 gr narxi, Surtiladigan (2/3/7gr), Sepiladigan
                    (5/10/30gr) va Tavsif. Rasmlarni URL link sifatida yozish MongoDB 512MB hajmini
                    tejaydi.
                  </p>
                </div>

                <a
                  href="/api/admin/excel/template"
                  download="annur_parfume_shablon.xlsx"
                  className="min-h-[42px] px-4 rounded-xl border border-[#D4AF37] text-[#E8C96B] hover:bg-[#D4AF37]/10 text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>Shablonni yuklab olish (.xlsx)</span>
                </a>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2 border-t border-[#231E16]">
                <select
                  value={importCat}
                  onChange={(e) => setImportCat(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl bg-[#1B1712] border border-[#2F281E] text-xs text-[#FAF6EE]"
                >
                  {data.categories.map((c) => (
                    <option key={c.cid} value={c.name}>
                      Standart kategoriya: {c.name}
                    </option>
                  ))}
                </select>

                <label className="flex-1 min-h-[42px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0A08] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>
                    {importing ? 'Yuklanmoqda...' : 'To‘ldirilgan Excel (.xlsx) faylni yuklash'}
                  </span>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    disabled={importing}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleExcelUpload(file);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Search + Add Product */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#8D8272] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Kod, brend yoki atir nomi bo'yicha qidirish..."
                  className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-[#14120F] border border-[#28221A] text-xs text-[#FAF6EE] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!perms.manage_products) {
                    handlePermissionDeniedResponse({
                      error: "Ruxsat yo'q! Yangi atir qo'shish uchun Asosiy Admin ruxsati kerak.",
                      code: 'PERMISSION_DENIED',
                      permission: 'manage_products',
                    });
                    return;
                  }
                  setPhotoUploadError('');
                  setProductForm(EMPTY_FORM);
                  setProductModalOpen(true);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0A08] font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Yangi atir qo'shish</span>
              </button>
            </div>

            {/* Products Table (Gram-only) */}
            <div className="p-4 rounded-2xl bg-[#14120F] border border-[#28221A] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#251F17] text-[#9E9382]">
                    <th className="py-2.5 pr-3">Kod</th>
                    <th className="py-2.5 pr-3">Mahsulot</th>
                    <th className="py-2.5 pr-3">Kategoriya</th>
                    <th className="py-2.5 pr-3 text-right">1 gr narxi</th>
                    <th className="py-2.5 pr-3 text-right">Surt. 2gr</th>
                    <th className="py-2.5 pr-3 text-right">Sepil. 5gr</th>
                    <th className="py-2.5 text-right">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#201B14]">
                  {filteredPerfumes.map((p) => (
                    <tr key={p.id} className="hover:bg-[#191611]">
                      <td className="py-3 pr-3 font-mono text-[#D4AF37]">{p.code || '—'}</td>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={p.photo || '/src/assets/images/perfume_oud_noir_1795892407775.jpg'}
                            alt={p.name}
                            className="w-8 h-8 rounded-lg object-cover border border-[#2B241B] bg-[#1B1712] shrink-0"
                          />
                          <div>
                            <div className="font-medium text-[#FAF6EE]">
                              {p.brand} {p.name}
                            </div>
                            <div className="text-[11px] text-[#9E9382]">{p.country}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-[#BFB5A4]">{p.category}</td>
                      <td className="py-3 pr-3 text-right font-mono text-[#E8C96B] tabular-nums">
                        {formatSom(p.gramPrice)}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono tabular-nums">
                        {formatSom(p.vp?.r2 || p.gramPrice * 2)}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono tabular-nums">
                        {formatSom(p.vp?.s5 || p.gramPrice * 5)}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setPhotoUploadError('');
                              setProductForm({
                                id: p.id,
                                code: p.code,
                                name: p.name,
                                brand: p.brand,
                                category: p.category,
                                country: p.country,
                                gramPrice: p.gramPrice,
                                r2: p.vp?.r2 || 0,
                                r3: p.vp?.r3 || 0,
                                r7: p.vp?.r7 || 0,
                                s5: p.vp?.s5 || 0,
                                s10: p.vp?.s10 || 0,
                                s30: p.vp?.s30 || 0,
                                occasions: p.occasions || [],
                                top: p.top,
                                heart: p.heart,
                                base: p.base,
                                description: p.description,
                                photo: p.photo,
                                available: p.available,
                              });
                              setProductModalOpen(true);
                            }}
                            aria-label="Tahrirlash"
                            className="p-2 rounded-lg text-[#BFB5A4] hover:text-[#D4AF37]"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePerfume(p.id)}
                            aria-label="O'chirish"
                            className="p-2 rounded-lg text-[#BFB5A4] hover:text-[#F87171]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. HERO TITLE, SUBTITLE & PROMO MARKETING CONTROL */}
        {section === 'marketing' && settingsDraft && (
          <form
            onSubmit={(e) => handleSaveSettings(e, 'hero')}
            className="p-6 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-5"
          >
            <div>
              <h2 className="font-display text-3xl font-semibold text-[#FAF6EE]">
                Kirish Matni (Title) va Marketing Aksiyalari
              </h2>
              <p className="text-xs text-[#9E9382] mt-1">
                Do'kon kirish qismidagi sarlavha, reklama tasmasi va sovg'a tester chegarasini
                boshqaring
              </p>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-[#A39887] mb-1">
                  Yuqori aksiya tasmasi (Promo Banner)
                </label>
                <input
                  type="text"
                  value={settingsDraft.promoBannerText}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, promoBannerText: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#1B1712] border border-[#2E271E] text-sm text-[#FAF6EE]"
                />
              </div>

              <div>
                <label className="block text-[#A39887] mb-1">Asosiy Kirish Sarlavhasi (Hero Title)</label>
                <input
                  type="text"
                  value={settingsDraft.heroTitle}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, heroTitle: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#1B1712] border border-[#2E271E] text-sm text-[#FAF6EE]"
                />
              </div>

              <div>
                <label className="block text-[#A39887] mb-1">Kirish ostki matni (Subtitle)</label>
                <textarea
                  rows={3}
                  value={settingsDraft.heroSubtitle}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, heroSubtitle: e.target.value })
                  }
                  className="w-full p-3.5 rounded-xl bg-[#1B1712] border border-[#2E271E] text-sm text-[#FAF6EE]"
                />
              </div>

              <div>
                <label className="block text-[#A39887] mb-1">
                  2 gr bepul sovg'a tester chegarasi (so'm)
                </label>
                <input
                  type="number"
                  value={settingsDraft.freeSampleThreshold}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      freeSampleThreshold: Number(e.target.value),
                    })
                  }
                  className="w-full sm:w-64 min-h-[42px] px-3.5 rounded-xl bg-[#1B1712] border border-[#2E271E] text-sm font-mono text-[#FAF6EE]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="min-h-[44px] px-6 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0A08] font-semibold text-xs"
            >
              Kirish va Marketingni saqlash
            </button>
          </form>
        )}

        {/* 5. CUSTOMERS BASE */}
        {section === 'customers' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-display text-3xl font-semibold text-[#FAF6EE]">
                Mijozlar bazasi ({filteredCustomers.length})
              </h2>
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Ism, telefon yoki shahar..."
                className="min-h-[40px] px-3.5 rounded-xl bg-[#14120F] border border-[#28221A] text-xs text-[#FAF6EE] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            {!perms.manage_customers ? (
              <div className="p-6 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-3 text-xs text-[#FCA5A5]">
                <p>Sizda mijozlar bazasini ko'rish huquqi yo'q.</p>
                <button
                  type="button"
                  onClick={() => handleRequestPermission('manage_customers')}
                  className="min-h-[38px] px-4 rounded-xl bg-[#D4AF37] text-[#0B0A08] font-semibold"
                >
                  Asosiy admindan ruxsat so'rash
                </button>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#14120F] border border-[#28221A] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#251F17] text-[#9E9382]">
                      <th className="py-2.5 pr-4">Mijoz</th>
                      <th className="py-2.5 pr-4">Telefon</th>
                      <th className="py-2.5 pr-4">Shahar</th>
                      <th className="py-2.5 pr-4 text-right">Buyurtmalar</th>
                      <th className="py-2.5 pr-4 text-right">Bonus ball</th>
                      <th className="py-2.5 text-right">Jami xarid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#201B14]">
                    {filteredCustomers.map((c) => (
                      <tr key={c.customerId} className="hover:bg-[#191611]">
                        <td className="py-3 pr-4 font-medium text-[#FAF6EE]">{c.name}</td>
                        <td className="py-3 pr-4 font-mono text-[#BFB5A4] tabular-nums">{c.phone}</td>
                        <td className="py-3 pr-4 text-[#BFB5A4]">{c.city}</td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums">
                          {c.ordersCount}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-[#D4AF37] tabular-nums">
                          {c.loyaltyPoints}
                        </td>
                        <td className="py-3 text-right font-mono text-[#E8C96B] tabular-nums">
                          {formatSom(c.totalSpent)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 6. SUPER ADMIN: SUB-ADMINS, PERMISSIONS & TELEGRAM LOGS */}
        {section === 'admins' && isSuper && (
          <div className="space-y-6">
            {/* Pending Permission Requests */}
            <div className="p-5 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#FAF6EE]">
                Ruxsat So'rovlari ({pendingRequests.length} ta kutilmoqda)
              </h2>

              {data.permissionRequests.length === 0 ? (
                <p className="text-xs text-[#9E9382]">
                  Hozircha kichkina adminlardan ruxsat so'rovlari kelmagan.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.permissionRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-3.5 rounded-xl bg-[#181511] border border-[#2A231A] flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[#FAF6EE]">
                          {req.subAdminName}{' '}
                          <span className="font-mono text-[#D4AF37]">({req.telegramId})</span>
                        </div>
                        <div className="text-[#BFB5A4] mt-0.5">
                          So'ralgan huquq: <strong>{req.permissionLabel}</strong>
                        </div>
                      </div>

                      {req.status === 'pending' ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleResolveRequest(req.id, 'approved')}
                            className="min-h-[34px] px-3 rounded-lg bg-[#22C55E] text-[#0B0A08] font-semibold flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Ruxsat berish</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResolveRequest(req.id, 'rejected')}
                            className="min-h-[34px] px-3 rounded-lg border border-[#7F1D1D] text-[#FCA5A5]"
                          >
                            Rad etish
                          </button>
                        </div>
                      ) : (
                        <span
                          className={`font-semibold ${
                            req.status === 'approved' ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'
                          }`}
                        >
                          {req.status === 'approved' ? 'Tasdiqlangan' : 'Rad etilgan'}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add Sub-Admin */}
            <form
              onSubmit={handleCreateSubAdmin}
              className="p-5 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-4"
            >
              <div className="flex items-center gap-2 text-[#D4AF37] text-xs font-semibold">
                <UserPlus className="w-4 h-4" />
                <span>Yangi Kichkina Admin Qo'shish</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  value={newSubTgId}
                  onChange={(e) => setNewSubTgId(e.target.value)}
                  placeholder="Telegram ID (masalan: 987654321)"
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#1B1712] border border-[#2F281E] font-mono text-[#FAF6EE]"
                />
                <input
                  type="text"
                  required
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  placeholder="Admin ismi (masalan: Dilshod Menejer)"
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#1B1712] border border-[#2F281E] text-[#FAF6EE]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {ALL_PERMISSIONS.filter((p) => p !== 'manage_admins').map((perm) => (
                  <label
                    key={perm}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-[#181511] border border-[#272119] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(newSubPerms[perm])}
                      onChange={(e) =>
                        setNewSubPerms({ ...newSubPerms, [perm]: e.target.checked })
                      }
                      className="accent-[#D4AF37]"
                    />
                    <span className="text-[#D9CEBC]">{PERMISSION_LABELS[perm]}</span>
                  </label>
                ))}
              </div>

              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0A08] font-semibold text-xs"
              >
                Kichkina admin qo'shish
              </button>
            </form>

            {/* Existing Sub-Admins */}
            <div className="p-5 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-4">
              <h3 className="text-sm font-semibold text-[#FAF6EE]">
                Kichkina Adminlar Huquqlari ({data.subAdmins.length})
              </h3>
              {data.subAdmins.map((sub) => (
                <div
                  key={sub.telegramId}
                  className="p-4 rounded-xl bg-[#181511] border border-[#272119] space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-sm text-[#FAF6EE]">{sub.name}</span>
                      <span className="ml-2 font-mono text-xs text-[#D4AF37]">
                        ID: {sub.telegramId}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteSubAdmin(sub.telegramId)}
                      className="p-1.5 text-[#9E9382] hover:text-[#F87171]"
                      aria-label="O'chirish"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {ALL_PERMISSIONS.filter((p) => p !== 'manage_admins').map((perm) => (
                      <label key={perm} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(sub.permissions[perm])}
                          onChange={() => handleToggleSubAdminPerm(sub, perm)}
                          className="accent-[#D4AF37]"
                        />
                        <span className="text-[#BFB5A4]">{PERMISSION_LABELS[perm]}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Telegram Bot Alert Log */}
            <div className="p-5 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-3">
              <h3 className="text-sm font-semibold text-[#FAF6EE]">
                Telegram Bot Xabarlari Jurnali
              </h3>
              {data.telegramLogs.length === 0 ? (
                <p className="text-xs text-[#9E9382]">Hozircha bot xabarlari yo'q.</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {data.telegramLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl bg-[#181511] border border-[#272119] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono text-[#D4AF37]">
                          {log.type === 'order' ? 'Yangi buyurtma xabari' : "Ruxsat so'rovi"} ·{' '}
                          {log.sentToTelegram ? 'Telegramga yuborildi' : 'Bot token kutilmoqda (jurnalga yozildi)'}
                        </span>
                        <span className="text-[#8D8272] font-mono">
                          {new Date(log.createdAt).toLocaleTimeString('uz-UZ')}
                        </span>
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-[#D9CEBC] text-[11px] leading-relaxed">
                        {log.message}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 7. MONGODB 512MB & DELIVERY SETTINGS */}
        {section === 'storage' && (
          <div className="space-y-6">
            <div className="p-6 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#D4AF37]">
                    <HardDrive className="w-4 h-4" />
                    <span>
                      Rejim:{' '}
                      {data.storage.engine === 'mongodb'
                        ? 'MongoDB Atlas (Ulangan)'
                        : 'Ixcham Lokal Baza (MongoDB schema bilan mos)'}
                    </span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#FAF6EE] mt-1">
                    MongoDB 512 MB Kvota Nazorati
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={handleCompactStorage}
                  className="min-h-[42px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0A08] font-semibold text-xs whitespace-nowrap shrink-0"
                >
                  Bazani optimallashtirish
                </button>
              </div>

              <div className="p-4 rounded-xl bg-[#181511] border border-[#272119] space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#D9CEBC]">
                    Band qilingan hajm:{' '}
                    <strong className="font-mono text-[#E8C96B]">{data.storage.usedMB} MB</strong> /
                    512 MB
                  </span>
                  <span className="font-mono text-[#86EFAC] tabular-nums">
                    {data.storage.usagePercent}% band
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#241E17] overflow-hidden">
                  <div
                    className="h-full bg-[#D4AF37]"
                    style={{ width: `${Math.max(1, data.storage.usagePercent)}%` }}
                  />
                </div>
                <p className="text-xs text-[#9E9382]">
                  Rasmlar bazaga base64 ko'rinishida yozilmaydi (faqat qisqa URL link saqlanadi).
                  Qolgan joyga taxminan{' '}
                  <span className="font-mono text-[#FAF6EE] tabular-nums">
                    {data.storage.estimatedOrdersCapacity.toLocaleString()}
                  </span>{' '}
                  ta buyurtma yoki{' '}
                  <span className="font-mono text-[#FAF6EE] tabular-nums">
                    {data.storage.estimatedPerfumesCapacity.toLocaleString()}
                  </span>{' '}
                  ta atir sig'adi.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {data.storage.collections.map((col) => (
                  <div
                    key={col.name}
                    className="p-4 rounded-xl bg-[#181511] border border-[#272119] flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-medium text-[#FAF6EE]">{col.name}</div>
                      <div className="text-[11px] text-[#9E9382]">{col.count} ta hujjat</div>
                    </div>
                    <span className="font-mono text-xs text-[#E8C96B] tabular-nums">
                      {(col.bytes / 1024).toFixed(2)} KB
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {settingsDraft && (
              <form
                onSubmit={(e) => handleSaveSettings(e, 'delivery')}
                className="p-6 rounded-2xl bg-[#14120F] border border-[#28221A] space-y-4"
              >
                <h3 className="font-display text-2xl font-semibold text-[#FAF6EE]">
                  Yetkazib berish va To'lov sozlamalari
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-[#9E9382] mb-1">Yetkazish narxi (so'm)</label>
                    <input
                      type="number"
                      value={settingsDraft.deliveryFee}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, deliveryFee: Number(e.target.value) })
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-sm font-mono text-[#FAF6EE]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9E9382] mb-1">
                      Bepul yetkazish chegarasi
                    </label>
                    <input
                      type="number"
                      value={settingsDraft.freeDeliveryFrom}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          freeDeliveryFrom: Number(e.target.value),
                        })
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-sm font-mono text-[#FAF6EE]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9E9382] mb-1">Minimal buyurtma</label>
                    <input
                      type="number"
                      value={settingsDraft.minOrder}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, minOrder: Number(e.target.value) })
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-sm font-mono text-[#FAF6EE]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-[#9E9382] mb-1">To'lov kartasi ma'lumoti</label>
                    <input
                      type="text"
                      value={settingsDraft.cardInfo}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, cardInfo: e.target.value })
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-sm font-mono text-[#FAF6EE]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9E9382] mb-1">Aloqa telefoni</label>
                    <input
                      type="text"
                      value={settingsDraft.phone}
                      onChange={(e) => setSettingsDraft({ ...settingsDraft, phone: e.target.value })}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-sm font-mono text-[#FAF6EE]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0A08] font-semibold text-xs"
                >
                  Sozlamalarni saqlash
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Gram-Only Perfume Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[90vh] bg-[#13100D] border border-[#2C251C] rounded-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[#251F17] flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold text-[#FAF6EE]">
                {productForm.id ? 'Atirni tahrirlash' : "Yangi atir qo'shish"}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-2 text-[#9E9382] hover:text-[#FAF6EE]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePerfume} className="overflow-y-auto p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[#9E9382] mb-1">Kod (masalan A34)</label>
                  <input
                    type="text"
                    value={productForm.code}
                    onChange={(e) => setProductForm({ ...productForm, code: e.target.value })}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] font-mono text-[#FAF6EE]"
                  />
                </div>
                <div>
                  <label className="block text-[#9E9382] mb-1">Brend</label>
                  <input
                    type="text"
                    value={productForm.brand}
                    onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-[#FAF6EE]"
                  />
                </div>
                <div>
                  <label className="block text-[#9E9382] mb-1">Atir nomi *</label>
                  <input
                    type="text"
                    required
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-[#FAF6EE]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[#9E9382] mb-1">Kategoriya</label>
                  <select
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-[#FAF6EE]"
                  >
                    {data.categories.map((c) => (
                      <option key={c.cid} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#9E9382] mb-1">Davlat</label>
                  <input
                    type="text"
                    value={productForm.country}
                    onChange={(e) => setProductForm({ ...productForm, country: e.target.value })}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-[#FAF6EE]"
                  />
                </div>
                <div>
                  <label className="block text-[#9E9382] mb-1">1 gramm narxi (so'm)</label>
                  <input
                    type="number"
                    value={productForm.gramPrice}
                    onChange={(e) =>
                      setProductForm({ ...productForm, gramPrice: Number(e.target.value) })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] font-mono text-[#FAF6EE]"
                  />
                </div>
              </div>

              {/* Photo Upload from Gallery + Live Preview */}
              <div className="p-3.5 rounded-xl bg-[#181511] border border-[#2A231A] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[#D4AF37] font-medium">Atir rasmi (Galereyadan yoki Link)</label>
                  <label
                    className={`min-h-[34px] px-3 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0A08] font-semibold flex items-center gap-1.5 cursor-pointer transition-opacity ${
                      uploadingPhoto ? 'opacity-60 pointer-events-none' : ''
                    }`}
                  >
                    {uploadingPhoto ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Yuklanmoqda...</span>
                      </>
                    ) : (
                      <>
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>Galereyadan rasm tanlash</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingPhoto}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleImageFileSelect(file);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  <img
                    src={productForm.photo || '/src/assets/images/perfume_oud_noir_1795892407775.jpg'}
                    alt="Oldindan ko'rish"
                    className="w-14 h-14 rounded-xl object-cover border border-[#2E271E] bg-[#13100D] shrink-0"
                  />
                  <input
                    type="text"
                    value={productForm.photo}
                    onChange={(e) => setProductForm({ ...productForm, photo: e.target.value })}
                    placeholder="https://i.ibb.co/... yoki galereyadan tanlang"
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] font-mono text-[11px] text-[#FAF6EE]"
                  />
                </div>

                {photoUploadError && (
                  <p className="text-[11px] text-[#F87171]">{photoUploadError}</p>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-[#231E16]">
                <div>
                  <label className="block text-[#9E9382] mb-1">Surtiladigan 2gr</label>
                  <input
                    type="number"
                    value={productForm.r2}
                    onChange={(e) => setProductForm({ ...productForm, r2: Number(e.target.value) })}
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] font-mono text-[#FAF6EE]"
                  />
                </div>
                <div>
                  <label className="block text-[#9E9382] mb-1">Surtiladigan 3gr</label>
                  <input
                    type="number"
                    value={productForm.r3}
                    onChange={(e) => setProductForm({ ...productForm, r3: Number(e.target.value) })}
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] font-mono text-[#FAF6EE]"
                  />
                </div>
                <div>
                  <label className="block text-[#9E9382] mb-1">Surtiladigan 7gr</label>
                  <input
                    type="number"
                    value={productForm.r7}
                    onChange={(e) => setProductForm({ ...productForm, r7: Number(e.target.value) })}
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] font-mono text-[#FAF6EE]"
                  />
                </div>
                <div>
                  <label className="block text-[#9E9382] mb-1">Sepiladigan 5gr</label>
                  <input
                    type="number"
                    value={productForm.s5}
                    onChange={(e) => setProductForm({ ...productForm, s5: Number(e.target.value) })}
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] font-mono text-[#FAF6EE]"
                  />
                </div>
                <div>
                  <label className="block text-[#9E9382] mb-1">Sepiladigan 10gr</label>
                  <input
                    type="number"
                    value={productForm.s10}
                    onChange={(e) => setProductForm({ ...productForm, s10: Number(e.target.value) })}
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] font-mono text-[#FAF6EE]"
                  />
                </div>
                <div>
                  <label className="block text-[#9E9382] mb-1">Sepiladigan 30gr</label>
                  <input
                    type="number"
                    value={productForm.s30}
                    onChange={(e) => setProductForm({ ...productForm, s30: Number(e.target.value) })}
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] font-mono text-[#FAF6EE]"
                  />
                </div>
              </div>

              {/* Occasion tags */}
              <div className="space-y-2 pt-2 border-t border-[#231E16]">
                <div className="text-[#D4AF37] font-medium">Qaysi holatlarga biriktirilsin?</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {OCCASION_TAGS.map((tag) => {
                    const checked = productForm.occasions.includes(tag.id);
                    return (
                      <label
                        key={tag.id}
                        className="flex items-center gap-2 p-2 rounded-xl bg-[#181511] border border-[#272119] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...productForm.occasions, tag.id]
                              : productForm.occasions.filter((id) => id !== tag.id);
                            setProductForm({ ...productForm, occasions: next });
                          }}
                          className="accent-[#D4AF37]"
                        />
                        <span className="text-[#D9CEBC]">{tag.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#231E16]">
                <input
                  type="text"
                  placeholder="Yuqori notalar"
                  value={productForm.top}
                  onChange={(e) => setProductForm({ ...productForm, top: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-[#FAF6EE]"
                />
                <input
                  type="text"
                  placeholder="O'rta notalar"
                  value={productForm.heart}
                  onChange={(e) => setProductForm({ ...productForm, heart: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-[#FAF6EE]"
                />
                <input
                  type="text"
                  placeholder="Baza notalar"
                  value={productForm.base}
                  onChange={(e) => setProductForm({ ...productForm, base: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-[#FAF6EE]"
                />
              </div>

              <textarea
                rows={2}
                placeholder="Atir tavsifi..."
                value={productForm.description}
                onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                className="w-full p-3 rounded-xl bg-[#1B1712] border border-[#2E271E] text-[#FAF6EE]"
              />

              <div className="flex items-center justify-between gap-3 pt-2">
                <label className="flex items-center gap-2 text-[#D9CEBC]">
                  <input
                    type="checkbox"
                    checked={productForm.available}
                    onChange={(e) =>
                      setProductForm({ ...productForm, available: e.target.checked })
                    }
                    className="accent-[#D4AF37]"
                  />
                  <span>Sotuvda mavjud</span>
                </label>

                <button
                  type="submit"
                  disabled={uploadingPhoto}
                  className="min-h-[42px] px-6 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-50 text-[#0B0A08] font-semibold"
                >
                  Saqlash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

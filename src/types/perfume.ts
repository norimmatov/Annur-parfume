export type VariantKey = 'r2' | 'r3' | 'r7' | 's5' | 's10' | 's30';

export type VariantGroup = 'surtiladigan' | 'sepiladigan';

export interface VariantSpec {
  k: VariantKey;
  g: number;
  group: VariantGroup;
  short: string;
  label: string;
}

export const VARIANTS: VariantSpec[] = [
  { k: 'r2', g: 2, group: 'surtiladigan', short: '2 gr', label: 'Surtiladigan 2 gr' },
  { k: 'r3', g: 3, group: 'surtiladigan', short: '3 gr', label: 'Surtiladigan 3 gr' },
  { k: 'r7', g: 7, group: 'surtiladigan', short: '7 gr', label: 'Surtiladigan 7 gr' },
  { k: 's5', g: 5, group: 'sepiladigan', short: '5 gr', label: 'Sepiladigan 5 gr' },
  { k: 's10', g: 10, group: 'sepiladigan', short: '10 gr', label: 'Sepiladigan 10 gr' },
  { k: 's30', g: 30, group: 'sepiladigan', short: '30 gr', label: 'Sepiladigan 30 gr' },
];

export const OCCASION_TAGS = [
  { id: 'kechki_jiddiy', title: 'Kechki uchrashuvga jiddiy atir', subtitle: 'Kuchli shleyf, ud, ambra va tamaki notalari' },
  { id: 'kundalik_ofis', title: 'Kundalik ofis va o‘qish uchun', subtitle: 'Toza, salqin va bezovta qilmaydigan iforlar' },
  { id: 'toy_tantana', title: 'To‘y va katta tantanalar uchun', subtitle: 'Uzoq masofadan seziladigan hashamatli ekstraktlar' },
  { id: 'sovga_uchun', title: 'Sovg‘a uchun eng sara tanlov', subtitle: 'Hammaga yoqadigan mashhur va nafis kompozitsiyalar' },
  { id: 'yozgi_salqin', title: 'Issiq ob-havo va sport uchun', subtitle: 'Sitrus, dengiz va yashil barglar uyg‘unligi' },
] as const;

export type OrderStatus = 'accepted' | 'preparing' | 'on_the_way' | 'delivered' | 'cancelled';

export interface PerfumeItem {
  id: string;
  code: string;
  name: string;
  brand: string;
  category: string;
  country: string;
  gramPrice: number;
  vp: Partial<Record<VariantKey, number>>;
  occasions: string[];
  top: string;
  heart: string;
  base: string;
  description: string;
  photo: string;
  available: boolean;
  salesCount?: number;
  createdAt?: string;
}

export interface CategoryItem {
  cid: string;
  name: string;
  sort: number;
}

export interface BranchItem {
  id: number;
  city: string;
  title: string;
  landmark: string;
  hours: string;
  phone: string;
  lat: number;
  lng: number;
}

export interface OrderLineItem {
  id: string;
  perfumeId: string;
  group: VariantGroup;
  grams: number;
  name: string;
  price: number;
  qty: number;
}

export interface OrderTimelineEvent {
  status: OrderStatus;
  label: string;
  timestamp: string;
  note?: string;
}

export interface OrderRecord {
  orderId: string;
  customerId: string;
  clientName: string;
  phone: string;
  address: string;
  locationCoords?: { lat: number; lng: number };
  branchId?: number;
  deliveryType: 'delivery' | 'pickup';
  payment: string;
  paymentType: 'cash' | 'card' | 'click_payme';
  note?: string;
  items: OrderLineItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: OrderStatus;
  courierName?: string;
  courierPhone?: string;
  etaMinutes?: number;
  timeline: OrderTimelineEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface CustomerRecord {
  customerId: string;
  name: string;
  phone: string;
  city: string;
  preferredBranchId?: number;
  ordersCount: number;
  totalSpent: number;
  loyaltyPoints: number;
  lastOrderAt: string;
  createdAt: string;
}

export interface StoreSettings {
  shopName: string;
  heroTitle: string;
  heroSubtitle: string;
  promoBannerText: string;
  freeSampleThreshold: number;
  deliveryFee: number;
  freeDeliveryFrom: number;
  minOrder: number;
  cardInfo: string;
  phone: string;
  hours: string;
}

export type AdminRole = 'super' | 'sub';

export type AdminPermission =
  | 'manage_orders'
  | 'manage_products'
  | 'manage_prices'
  | 'manage_hero'
  | 'manage_excel'
  | 'manage_customers'
  | 'manage_settings'
  | 'manage_admins';

export const PERMISSION_LABELS: Record<AdminPermission, string> = {
  manage_orders: 'Buyurtmalar holatini boshqarish',
  manage_products: "Atir qo'shish va tahrirlash",
  manage_prices: "Narxlarni o'zgartirish",
  manage_hero: "Kirish sarlavhasi (Title) va aksiyalar",
  manage_excel: 'Excel shablon va import/hisobot',
  manage_customers: "Mijozlar bazasini ko'rish",
  manage_settings: "Yetkazib berish va tizim sozlamalari",
  manage_admins: "Kichkina adminlar va huquqlarni boshqarish",
};

export interface SubAdminRecord {
  telegramId: string;
  name: string;
  permissions: Record<AdminPermission, boolean>;
  createdAt: string;
}

export interface PermissionRequestRecord {
  id: string;
  telegramId: string;
  subAdminName: string;
  permission: AdminPermission;
  permissionLabel: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface TelegramLogEntry {
  id: string;
  type: 'order' | 'permission_request';
  recipientCount: number;
  sentToTelegram: boolean;
  message: string;
  createdAt: string;
}

export interface StorageStats {
  engine: 'mongodb' | 'local-compact';
  limitBytes: number;
  usedBytes: number;
  usedMB: number;
  usagePercent: number;
  collections: {
    name: string;
    count: number;
    bytes: number;
  }[];
  estimatedOrdersCapacity: number;
  estimatedPerfumesCapacity: number;
}

export interface AnalyticsSummary {
  totalRevenue: number;
  totalOrders: number;
  activeOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  avgOrderValue: number;
  totalCustomers: number;
  dailyRevenue: { date: string; label: string; revenue: number; orders: number }[];
  categoryShare: { category: string; revenue: number; count: number }[];
  variantMix: { group: string; count: number; revenue: number }[];
  topPerfumes: { name: string; code: string; units: number; revenue: number }[];
}

export function minGramsForGroup(group: VariantGroup): number {
  return group === 'surtiladigan' ? 2 : 5;
}

export function effectiveGramRate(item: PerfumeItem, group: VariantGroup): number {
  if (item.gramPrice > 0) return item.gramPrice;
  if (group === 'surtiladigan') {
    if (item.vp?.r3 && item.vp.r3 > 0) return Math.round(item.vp.r3 / 3);
    if (item.vp?.r2 && item.vp.r2 > 0) return Math.round(item.vp.r2 / 2);
    if (item.vp?.r7 && item.vp.r7 > 0) return Math.round(item.vp.r7 / 7);
  } else {
    if (item.vp?.s10 && item.vp.s10 > 0) return Math.round(item.vp.s10 / 10);
    if (item.vp?.s5 && item.vp.s5 > 0) return Math.round(item.vp.s5 / 5);
    if (item.vp?.s30 && item.vp.s30 > 0) return Math.round(item.vp.s30 / 30);
  }
  return 0;
}

export function calcGramPrice(item: PerfumeItem, group: VariantGroup, grams: number): number {
  const minG = minGramsForGroup(group);
  const g = Math.max(minG, Math.round(grams || minG));
  const presetMatch = VARIANTS.find((v) => v.group === group && v.g === g);
  if (presetMatch) {
    const explicit = item.vp?.[presetMatch.k];
    if (explicit && explicit > 0) return explicit;
  }
  const rate = effectiveGramRate(item, group);
  if (rate <= 0) return 0;
  return Math.round((rate * g) / 500) * 500;
}

export function getGroupPresets(item: PerfumeItem, group: VariantGroup) {
  return VARIANTS.filter((v) => v.group === group)
    .map((v) => ({
      ...v,
      price: calcGramPrice(item, group, v.g),
    }))
    .filter((v) => v.price > 0);
}

export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const q =
    s1 * s1 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * s2 * s2;
  return 2 * R * Math.atan2(Math.sqrt(q), Math.sqrt(1 - q));
}

export function formatSom(n: number): string {
  return `${Math.round(n || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so'm`;
}

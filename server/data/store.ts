import fs from 'fs';
import path from 'path';
import mongoose, { Schema } from 'mongoose';
import type {
  AdminPermission,
  AnalyticsSummary,
  BranchItem,
  CategoryItem,
  CustomerRecord,
  OrderLineItem,
  OrderRecord,
  OrderStatus,
  PerfumeItem,
  PermissionRequestRecord,
  StorageStats,
  StoreSettings,
  SubAdminRecord,
  TelegramLogEntry,
  VariantGroup,
} from '../../src/types/perfume.ts';
import {
  PERMISSION_LABELS,
  calcGramPrice,
  minGramsForGroup,
} from '../../src/types/perfume.ts';
import type { ParsedExcelRow } from '../excel.ts';
import { genderKeyword } from '../excel.ts';

const LIMIT_512MB = 512 * 1024 * 1024;
const DATA_FILE = path.resolve(process.cwd(), 'data', 'annur-store.json');

export const OFFICIAL_BRANCHES: BranchItem[] = [
  {
    id: 1,
    city: 'Samarqand',
    title: "DAHBET 233-MO'LJAL",
    landmark: 'Arag zavod mosti tagi',
    hours: '09:00 – 22:00',
    phone: '+998 90 123 01 01',
    lat: 39.6712,
    lng: 66.9684,
  },
  {
    id: 2,
    city: 'Samarqand',
    title: "MIRZO ULUG'BEK 89-MO'LJAL",
    landmark: 'Selxoz chorraha',
    hours: '09:00 – 22:00',
    phone: '+998 90 123 01 02',
    lat: 39.6608,
    lng: 66.9295,
  },
  {
    id: 3,
    city: 'Samarqand',
    title: 'PAVAROT',
    landmark: 'Samsung Centr, 1-qavat',
    hours: '09:30 – 22:00',
    phone: '+998 90 123 01 03',
    lat: 39.6542,
    lng: 66.9597,
  },
  {
    id: 4,
    city: 'Samarqand',
    title: 'VAGZAL',
    landmark: 'Saodat Market yonida',
    hours: '09:00 – 21:30',
    phone: '+998 90 123 01 04',
    lat: 39.6851,
    lng: 66.9288,
  },
  {
    id: 5,
    city: 'Jizzax',
    title: 'JIZZAX SHAHAR',
    landmark: 'Korzinka, 1-qavat',
    hours: '09:00 – 22:00',
    phone: '+998 90 123 02 01',
    lat: 40.1158,
    lng: 67.8422,
  },
  {
    id: 6,
    city: 'Jizzax',
    title: 'JIZZAX SHAHAR',
    landmark: "Ko'k Saroy savdo markazi",
    hours: '09:30 – 22:00',
    phone: '+998 90 123 02 02',
    lat: 40.1235,
    lng: 67.8286,
  },
  {
    id: 7,
    city: 'Navoiy',
    title: 'NAVOIY SHAHAR',
    landmark: 'New Brend savdo markazi, 1-qavat',
    hours: '09:00 – 22:00',
    phone: '+998 90 123 03 01',
    lat: 40.0844,
    lng: 65.3792,
  },
  {
    id: 8,
    city: 'Xorazm, Xiva',
    title: 'XIVA SHAHAR',
    landmark: 'Giper savdo markazi',
    hours: '09:00 – 21:30',
    phone: '+998 90 123 04 01',
    lat: 41.3785,
    lng: 60.3639,
  },
];

interface StoreData {
  settings: StoreSettings;
  adminPasscodeHash: string;
  ownerTelegramId: string;
  subAdmins: SubAdminRecord[];
  permissionRequests: PermissionRequestRecord[];
  telegramLogs: TelegramLogEntry[];
  orderCounter: number;
  categories: CategoryItem[];
  perfumes: PerfumeItem[];
  orders: OrderRecord[];
  customers: CustomerRecord[];
}

const IMG_OUD = '/src/assets/images/perfume_oud_noir_1795892407775.jpg';
const IMG_AMBER = '/src/assets/images/perfume_amber_rose_1795892409416.jpg';
const IMG_ROLLON = '/src/assets/images/perfume_rollon_attar_1795892409751.jpg';
const IMG_SPRAY = '/src/assets/images/perfume_atomizer_spray_1795892411718.jpg';

function isoDaysAgo(days: number, hour = 14): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 25, 0, 0);
  return d.toISOString();
}

function buildInitialSeed(): StoreData {
  const categories: CategoryItem[] = [
    { cid: 'cat_men', name: 'Erkaklar atirlari', sort: 1 },
    { cid: 'cat_women', name: 'Ayollar atirlari', sort: 2 },
    { cid: 'cat_unisex', name: 'Unisex atirlar', sort: 3 },
  ];

  const perfumes: PerfumeItem[] = [
    {
      id: 'p_a34',
      code: 'A34',
      name: 'Sauvage Elixir',
      brand: 'Dior',
      category: 'Erkaklar atirlari',
      country: 'Fransiya',
      gramPrice: 22000,
      vp: { r2: 45000, r3: 65000, r7: 145000, s5: 110000, s10: 205000, s30: 560000 },
      occasions: ['kechki_jiddiy', 'toy_tantana', 'sovga_uchun'],
      top: 'Greyfurt, Dolchin, Kardamon',
      heart: 'Lavanda',
      base: 'Sandal daraxti, Ambra, Vetiver',
      description: "Alyuminy idishda keltirilgan asl fransuz konsentratidan aniq tarozida quyiladi. Kuchli va uzoq saqlanuvchi jiddiy ifor.",
      photo: IMG_OUD,
      available: true,
      salesCount: 48,
      createdAt: isoDaysAgo(30),
    },
    {
      id: 'p_a12',
      code: 'A12',
      name: 'Oud Wood',
      brand: 'Tom Ford',
      category: 'Erkaklar atirlari',
      country: 'AQSH',
      gramPrice: 28000,
      vp: { r2: 56000, r3: 82000, r7: 185000, s5: 140000, s10: 265000, s30: 740000 },
      occasions: ['kechki_jiddiy', 'toy_tantana'],
      top: "Qizil daraxt, Kardamon, Qalampir",
      heart: "Ud daraxti, Sandal, Vetiver",
      base: "Tonka loviyasi, Vanil, Ambra",
      description: "Nodir ud va issiq sandal uyg'unligidagi klassik sharqona yog'ochli kompozitsiya.",
      photo: IMG_ROLLON,
      available: true,
      salesCount: 39,
      createdAt: isoDaysAgo(28),
    },
    {
      id: 'p_b08',
      code: 'B08',
      name: 'Baccarat Rouge 540',
      brand: 'Maison Francis Kurkdjian',
      category: 'Unisex atirlar',
      country: 'Fransiya',
      gramPrice: 32000,
      vp: { r2: 65000, r3: 95000, r7: 215000, s5: 160000, s10: 305000, s30: 850000 },
      occasions: ['toy_tantana', 'sovga_uchun', 'kechki_jiddiy'],
      top: "Za'faron, Jasmin",
      heart: 'Ambra daraxti, Kulrang ambra',
      base: 'Archa yelimi, Kedr',
      description: "Shaffof karamel, za'faron va qimmatbaho ambra izi qoldiruvchi afsonaviy unisex ekstrakt.",
      photo: IMG_AMBER,
      available: true,
      salesCount: 64,
      createdAt: isoDaysAgo(26),
    },
    {
      id: 'p_b19',
      code: 'B19',
      name: 'Libre Intense',
      brand: 'Yves Saint Laurent',
      category: 'Ayollar atirlari',
      country: 'Fransiya',
      gramPrice: 20000,
      vp: { r2: 40000, r3: 58000, r7: 132000, s5: 98000, s10: 185000, s30: 510000 },
      occasions: ['kechki_jiddiy', 'sovga_uchun'],
      top: 'Mandarin, Bergamot, Lavanda',
      heart: 'Apelsin guli, Orxideya, Jasmin',
      base: 'Madagaskar vanili, Tonka, Ambra',
      description: "Issiq vanil va gul notalari bilan ayollarga o'ziga xos nazokat bag'ishlaydi.",
      photo: IMG_AMBER,
      available: true,
      salesCount: 31,
      createdAt: isoDaysAgo(25),
    },
    {
      id: 'p_u01',
      code: 'U01',
      name: 'Aventus',
      brand: 'Creed',
      category: 'Erkaklar atirlari',
      country: 'Fransiya',
      gramPrice: 30000,
      vp: { r2: 60000, r3: 88000, r7: 198000, s5: 150000, s10: 285000, s30: 790000 },
      occasions: ['kundalik_ofis', 'toy_tantana', 'sovga_uchun'],
      top: 'Ananas, Bergamot, Qora smorodina, Olma',
      heart: 'Qayin daraxti, Patchouli, Jasmin',
      base: 'Mushk, Eman moxi, Vanil',
      description: "Yetakchilik va muvaffaqiyat ramzi: tutunli ananas va bergamotning betakror shleyfi.",
      photo: IMG_SPRAY,
      available: true,
      salesCount: 52,
      createdAt: isoDaysAgo(24),
    },
    {
      id: 'p_b24',
      code: 'B24',
      name: 'Delina Exclusif',
      brand: 'Parfums de Marly',
      category: 'Ayollar atirlari',
      country: 'Fransiya',
      gramPrice: 27000,
      vp: { r2: 55000, r3: 80000, r7: 180000, s5: 135000, s10: 255000, s30: 710000 },
      occasions: ['sovga_uchun', 'toy_tantana'],
      top: 'Nok, Lichi, Greyfurt',
      heart: 'Turkiya atirguli, Tutatqi, Ud',
      base: 'Vanil, Ambra, Yog‘och notalari',
      description: "Nozik turk atirguli va shirin lichi bilan boyitilgan baxmaldek mayin ayollar ifori.",
      photo: IMG_AMBER,
      available: true,
      salesCount: 27,
      createdAt: isoDaysAgo(22),
    },
    {
      id: 'p_u07',
      code: 'U07',
      name: "Bal d'Afrique",
      brand: 'Byredo',
      category: 'Unisex atirlar',
      country: 'Shvetsiya',
      gramPrice: 25000,
      vp: { r2: 50000, r3: 72000, r7: 165000, s5: 125000, s10: 235000, s30: 660000 },
      occasions: ['kundalik_ofis', 'yozgi_salqin'],
      top: 'Bergamot, Limon, Neroli',
      heart: 'Binafsha, Yasmin barglari, Siklamen',
      base: 'Vetiver, Qora ambra, Mushk',
      description: "Toza tsitrus va issiq vetiver uyg'unligi — kundalik ofis va o'qish uchun juda qulay.",
      photo: IMG_SPRAY,
      available: true,
      salesCount: 22,
      createdAt: isoDaysAgo(20),
    },
    {
      id: 'p_a21',
      code: 'A21',
      name: 'Bleu de Chanel Parfum',
      brand: 'Chanel',
      category: 'Erkaklar atirlari',
      country: 'Fransiya',
      gramPrice: 21000,
      vp: { r2: 42000, r3: 62000, r7: 140000, s5: 105000, s10: 198000, s30: 540000 },
      occasions: ['kundalik_ofis', 'sovga_uchun'],
      top: 'Limon qobig‘i, Bergamot, Yalpiz',
      heart: 'Lavanda, Geran, Ananas',
      base: 'Yangi Kaledoniya sandali, Kedr',
      description: "Ishbilarmonlar va klassik uslub ixlosmandlari uchun beg'ubor yog'ochli-aromatik ifor.",
      photo: IMG_OUD,
      available: true,
      salesCount: 44,
      createdAt: isoDaysAgo(18),
    },
    {
      id: 'p_u15',
      code: 'U15',
      name: 'Oud for Greatness',
      brand: 'Initio Parfums',
      category: 'Unisex atirlar',
      country: 'Fransiya',
      gramPrice: 31000,
      vp: { r2: 62000, r3: 90000, r7: 205000, s5: 155000, s10: 295000, s30: 820000 },
      occasions: ['kechki_jiddiy', 'toy_tantana'],
      top: "Za'faron, Muskat yong'og'i, Lavanda",
      heart: 'Tabiiy agar daraxti (Ud)',
      base: 'Patchouli, Mushk',
      description: "Kuchli, viqorli va uzoq masofadan seziladigan premium sharqona ud ekstrakti.",
      photo: IMG_ROLLON,
      available: true,
      salesCount: 35,
      createdAt: isoDaysAgo(15),
    },
    {
      id: 'p_b31',
      code: 'B31',
      name: "Love, Don't Be Shy",
      brand: 'Kilian',
      category: 'Ayollar atirlari',
      country: 'Fransiya',
      gramPrice: 26000,
      vp: { r2: 52000, r3: 76000, r7: 172000, s5: 130000, s10: 245000, s30: 680000 },
      occasions: ['sovga_uchun', 'kechki_jiddiy'],
      top: 'Neroli, Bergamot, Pushti qalampir',
      heart: 'Apelsin guli, Atirgul, Iris',
      base: 'Zefir, Vanil, Karamel, Mushk',
      description: "Mayin karamel va apelsin guli notalari bilan shirin hamda unutilmas ayollar atiri.",
      photo: IMG_AMBER,
      available: true,
      salesCount: 29,
      createdAt: isoDaysAgo(12),
    },
    {
      id: 'p_a40',
      code: 'A40',
      name: 'Acqua di Gio Profondo',
      brand: 'Giorgio Armani',
      category: 'Erkaklar atirlari',
      country: 'Italiya',
      gramPrice: 18000,
      vp: { r2: 36000, r3: 52000, r7: 118000, s5: 90000, s10: 170000, s30: 470000 },
      occasions: ['yozgi_salqin', 'kundalik_ofis'],
      top: 'Dengiz notalari, Yashil mandarin, Bergamot',
      heart: 'Rozmarin, Lavanda, Kiparis',
      base: 'Mineral notalar, Mushk, Patchouli',
      description: "Salqin dengiz shabadasi va toza sitrus uyg'unligi — issiq ob-havo va sport uslubi uchun ideal.",
      photo: IMG_SPRAY,
      available: true,
      salesCount: 41,
      createdAt: isoDaysAgo(10),
    },
    {
      id: 'p_u22',
      code: 'U22',
      name: 'XJ 1861 Naxos',
      brand: 'Xerjoff',
      category: 'Unisex atirlar',
      country: 'Italiya',
      gramPrice: 29000,
      vp: { r2: 58000, r3: 85000, r7: 192000, s5: 145000, s10: 275000, s30: 760000 },
      occasions: ['kechki_jiddiy', 'toy_tantana'],
      top: 'Lavanda, Bergamot, Limon',
      heart: 'Asal, Dolchin, Kaşmeran, Jasmin',
      base: 'Tamaki bargi, Tonka, Vanil',
      description: "Asal, dolchin va iliq tamaki barglaridan iborat Italiya nish parfumeriyasi durdonasi.",
      photo: IMG_ROLLON,
      available: true,
      salesCount: 25,
      createdAt: isoDaysAgo(7),
    },
  ];

  const customers: CustomerRecord[] = [
    {
      customerId: 'cust_demo_01',
      name: 'Sardorbek Alimov',
      phone: '+998 90 455 12 34',
      city: 'Samarqand',
      preferredBranchId: 3,
      ordersCount: 4,
      totalSpent: 1140000,
      loyaltyPoints: 1140,
      lastOrderAt: isoDaysAgo(0, 11),
      createdAt: isoDaysAgo(40),
    },
    {
      customerId: 'cust_demo_02',
      name: 'Madina Karimova',
      phone: '+998 91 778 88 99',
      city: 'Jizzax',
      preferredBranchId: 5,
      ordersCount: 3,
      totalSpent: 790000,
      loyaltyPoints: 790,
      lastOrderAt: isoDaysAgo(1, 16),
      createdAt: isoDaysAgo(35),
    },
    {
      customerId: 'cust_demo_03',
      name: 'Jasur Rustamov',
      phone: '+998 93 321 44 55',
      city: 'Navoiy',
      preferredBranchId: 7,
      ordersCount: 2,
      totalSpent: 930000,
      loyaltyPoints: 930,
      lastOrderAt: isoDaysAgo(2, 18),
      createdAt: isoDaysAgo(28),
    },
    {
      customerId: 'cust_demo_04',
      name: 'Dilnoza Tursunova',
      phone: '+998 99 612 70 80',
      city: 'Xiva',
      preferredBranchId: 8,
      ordersCount: 2,
      totalSpent: 495000,
      loyaltyPoints: 495,
      lastOrderAt: isoDaysAgo(4, 13),
      createdAt: isoDaysAgo(20),
    },
  ];

  const orders: OrderRecord[] = [
    {
      orderId: 'ORD-1008',
      customerId: 'cust_demo_01',
      clientName: 'Sardorbek Alimov',
      phone: '+998 90 455 12 34',
      address: "Samarqand sh., Mirzo Ulug'bek ko'chasi 42",
      locationCoords: { lat: 39.6615, lng: 66.9351 },
      branchId: 3,
      deliveryType: 'delivery',
      payment: 'Click / Payme',
      paymentType: 'click_payme',
      note: "Qo'ng'iroq qilib keling",
      items: [
        {
          id: 'p_a34~s~10',
          perfumeId: 'p_a34',
          group: 'sepiladigan',
          grams: 10,
          name: '[A34] Dior Sauvage Elixir — Sepiladigan 10 gr',
          price: 205000,
          qty: 1,
        },
        {
          id: 'p_a12~r~3',
          perfumeId: 'p_a12',
          group: 'surtiladigan',
          grams: 3,
          name: '[A12] Tom Ford Oud Wood — Surtiladigan 3 gr',
          price: 82000,
          qty: 1,
        },
      ],
      subtotal: 287000,
      deliveryFee: 0,
      total: 287000,
      status: 'on_the_way',
      courierName: 'Azizbek (Kuryer)',
      courierPhone: '+998 97 500 22 11',
      etaMinutes: 22,
      timeline: [
        { status: 'accepted', label: 'Buyurtma qabul qilindi', timestamp: isoDaysAgo(0, 10) },
        { status: 'preparing', label: 'Flakon quyildi va qadoqlandi', timestamp: isoDaysAgo(0, 10) },
        {
          status: 'on_the_way',
          label: 'Kuryer yo‘lga chiqdi (Samsung Centr filiali)',
          timestamp: isoDaysAgo(0, 11),
        },
      ],
      createdAt: isoDaysAgo(0, 10),
      updatedAt: isoDaysAgo(0, 11),
    },
    {
      orderId: 'ORD-1007',
      customerId: 'cust_demo_02',
      clientName: 'Madina Karimova',
      phone: '+998 91 778 88 99',
      address: 'Jizzax, JIZZAX SHAHAR (Korzinka, 1-qavat) — olib ketish',
      locationCoords: { lat: 40.1158, lng: 67.8422 },
      branchId: 5,
      deliveryType: 'pickup',
      payment: 'Karta orqali',
      paymentType: 'card',
      items: [
        {
          id: 'p_b08~s~10',
          perfumeId: 'p_b08',
          group: 'sepiladigan',
          grams: 10,
          name: '[B08] MFK Baccarat Rouge 540 — Sepiladigan 10 gr',
          price: 305000,
          qty: 1,
        },
      ],
      subtotal: 305000,
      deliveryFee: 0,
      total: 305000,
      status: 'preparing',
      etaMinutes: 15,
      timeline: [
        { status: 'accepted', label: 'Buyurtma qabul qilindi', timestamp: isoDaysAgo(0, 12) },
        { status: 'preparing', label: 'Jizzax filialida tayyorlanmoqda', timestamp: isoDaysAgo(0, 12) },
      ],
      createdAt: isoDaysAgo(0, 12),
      updatedAt: isoDaysAgo(0, 12),
    },
    {
      orderId: 'ORD-1006',
      customerId: 'cust_demo_03',
      clientName: 'Jasur Rustamov',
      phone: '+998 93 321 44 55',
      address: 'Navoiy sh., G‘alaba shoh ko‘chasi 18',
      locationCoords: { lat: 40.0885, lng: 65.3741 },
      branchId: 7,
      deliveryType: 'delivery',
      payment: 'Naqd pul',
      paymentType: 'cash',
      items: [
        {
          id: 'p_a21~s~30',
          perfumeId: 'p_a21',
          group: 'sepiladigan',
          grams: 30,
          name: '[A21] Chanel Bleu de Chanel Parfum — Sepiladigan 30 gr',
          price: 540000,
          qty: 1,
        },
      ],
      subtotal: 540000,
      deliveryFee: 0,
      total: 540000,
      status: 'delivered',
      courierName: 'Sherzod',
      etaMinutes: 0,
      timeline: [
        { status: 'accepted', label: 'Buyurtma qabul qilindi', timestamp: isoDaysAgo(1, 14) },
        { status: 'delivered', label: 'Muvaffaqiyatli yetkazildi', timestamp: isoDaysAgo(1, 16) },
      ],
      createdAt: isoDaysAgo(1, 14),
      updatedAt: isoDaysAgo(1, 16),
    },
    {
      orderId: 'ORD-1005',
      customerId: 'cust_demo_01',
      clientName: 'Sardorbek Alimov',
      phone: '+998 90 455 12 34',
      address: 'Samarqand, Dahbet 233',
      branchId: 1,
      deliveryType: 'delivery',
      payment: 'Click / Payme',
      paymentType: 'click_payme',
      items: [
        {
          id: 'p_u01~s~30',
          perfumeId: 'p_u01',
          group: 'sepiladigan',
          grams: 30,
          name: '[U01] Creed Aventus — Sepiladigan 30 gr',
          price: 790000,
          qty: 1,
        },
      ],
      subtotal: 790000,
      deliveryFee: 0,
      total: 790000,
      status: 'delivered',
      timeline: [
        { status: 'accepted', label: 'Buyurtma qabul qilindi', timestamp: isoDaysAgo(2, 11) },
        { status: 'delivered', label: 'Yetkazildi', timestamp: isoDaysAgo(2, 13) },
      ],
      createdAt: isoDaysAgo(2, 11),
      updatedAt: isoDaysAgo(2, 13),
    },
    {
      orderId: 'ORD-1004',
      customerId: 'cust_demo_04',
      clientName: 'Dilnoza Tursunova',
      phone: '+998 99 612 70 80',
      address: 'Xiva sh., Giper savdo markazi yonida',
      branchId: 8,
      deliveryType: 'delivery',
      payment: 'Naqd pul',
      paymentType: 'cash',
      items: [
        {
          id: 'p_b24~s~10',
          perfumeId: 'p_b24',
          group: 'sepiladigan',
          grams: 10,
          name: '[B24] Parfums de Marly Delina Exclusif — Sepiladigan 10 gr',
          price: 255000,
          qty: 1,
        },
        {
          id: 'p_b19~r~7',
          perfumeId: 'p_b19',
          group: 'surtiladigan',
          grams: 7,
          name: '[B19] YSL Libre Intense — Surtiladigan 7 gr',
          price: 132000,
          qty: 1,
        },
      ],
      subtotal: 387000,
      deliveryFee: 0,
      total: 387000,
      status: 'delivered',
      timeline: [
        { status: 'accepted', label: 'Buyurtma qabul qilindi', timestamp: isoDaysAgo(3, 15) },
        { status: 'delivered', label: 'Yetkazildi', timestamp: isoDaysAgo(3, 17) },
      ],
      createdAt: isoDaysAgo(3, 15),
      updatedAt: isoDaysAgo(3, 17),
    },
    {
      orderId: 'ORD-1003',
      customerId: 'cust_demo_02',
      clientName: 'Madina Karimova',
      phone: '+998 91 778 88 99',
      address: "Jizzax sh., Ko'k Saroy — olib ketish",
      branchId: 6,
      deliveryType: 'pickup',
      payment: 'Karta orqali',
      paymentType: 'card',
      items: [
        {
          id: 'p_b31~s~10',
          perfumeId: 'p_b31',
          group: 'sepiladigan',
          grams: 10,
          name: "[B31] Kilian Love, Don't Be Shy — Sepiladigan 10 gr",
          price: 245000,
          qty: 2,
        },
      ],
      subtotal: 490000,
      deliveryFee: 0,
      total: 490000,
      status: 'delivered',
      timeline: [
        { status: 'accepted', label: 'Buyurtma qabul qilindi', timestamp: isoDaysAgo(5, 13) },
        { status: 'delivered', label: 'Yetkazildi', timestamp: isoDaysAgo(5, 14) },
      ],
      createdAt: isoDaysAgo(5, 13),
      updatedAt: isoDaysAgo(5, 14),
    },
  ];

  return {
    settings: {
      shopName: 'ANNUR PARFUME',
      heroTitle: "Asl fransuz va sharqona atirlar — aniq tarozida grammlab",
      heroSubtitle:
        "Katta alyuminy idishlarda keltirilgan sof konsentratlardan surtiladigan (min 2 gr) va sepiladigan (min 5 gr) qilib o'zingiz istagan hajmda quydiring.",
      promoBannerText:
        "200 000 so'mdan yuqori xaridga 2 gr sovg'a atir namunasi · 250 000 so'mdan bepul yetkazish",
      freeSampleThreshold: 200000,
      deliveryFee: 20000,
      freeDeliveryFrom: 250000,
      minOrder: 40000,
      cardInfo: '8600 •••• •••• 7744 — ANNUR PARFUME',
      phone: '+998 90 123 00 00',
      hours: 'Har kuni 09:00 – 22:00',
    },
    adminPasscodeHash: '',
    ownerTelegramId: '',
    subAdmins: [],
    permissionRequests: [],
    telegramLogs: [],
    orderCounter: 1008,
    categories,
    perfumes,
    orders,
    customers,
  };
}

// =====================================
// MONGODB SCHEMAS (512MB OPTIMIZED)
// =====================================
const perfumeMongoSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    code: { type: String, default: '' },
    name: { type: String, required: true },
    brand: { type: String, default: '' },
    category: { type: String, required: true },
    country: { type: String, default: '' },
    gramPrice: { type: Number, default: 0 },
    vp: { type: Schema.Types.Mixed, default: {} },
    occasions: { type: [String], default: [] },
    top: { type: String, default: '' },
    heart: { type: String, default: '' },
    base: { type: String, default: '' },
    description: { type: String, default: '' },
    photo: { type: String, default: '' },
    available: { type: Boolean, default: true },
    salesCount: { type: Number, default: 0 },
  },
  { timestamps: true, minimize: true }
);

const categoryMongoSchema = new Schema({
  cid: { type: String, required: true, unique: true },
  name: { type: String, required: true, unique: true },
  sort: { type: Number, default: 0 },
});

const orderMongoSchema = new Schema(
  {
    orderId: { type: String, required: true, unique: true },
    customerId: String,
    clientName: String,
    phone: String,
    address: String,
    locationCoords: Schema.Types.Mixed,
    branchId: Number,
    deliveryType: String,
    payment: String,
    paymentType: String,
    note: String,
    items: { type: [Schema.Types.Mixed], default: [] },
    subtotal: Number,
    deliveryFee: Number,
    total: Number,
    status: String,
    courierName: String,
    courierPhone: String,
    etaMinutes: Number,
    timeline: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true, minimize: true }
);
orderMongoSchema.index({ customerId: 1, createdAt: -1 });
orderMongoSchema.index({ status: 1, createdAt: -1 });

const customerMongoSchema = new Schema(
  {
    customerId: { type: String, required: true, unique: true },
    name: String,
    phone: String,
    city: String,
    preferredBranchId: Number,
    ordersCount: { type: Number, default: 0 },
    totalSpent: { type: Number, default: 0 },
    loyaltyPoints: { type: Number, default: 0 },
    lastOrderAt: String,
  },
  { timestamps: true, minimize: true }
);

const metaMongoSchema = new Schema({
  _id: String,
  settings: Schema.Types.Mixed,
  adminPasscodeHash: String,
  ownerTelegramId: String,
  subAdmins: { type: [Schema.Types.Mixed], default: [] },
  permissionRequests: { type: [Schema.Types.Mixed], default: [] },
  telegramLogs: { type: [Schema.Types.Mixed], default: [] },
  orderCounter: Number,
});

const PerfumeModel = mongoose.models.AnnurPerfume || mongoose.model('AnnurPerfume', perfumeMongoSchema);
const CategoryModel = mongoose.models.AnnurCategory || mongoose.model('AnnurCategory', categoryMongoSchema);
const OrderModel = mongoose.models.AnnurOrder || mongoose.model('AnnurOrder', orderMongoSchema);
const CustomerModel = mongoose.models.AnnurCustomer || mongoose.model('AnnurCustomer', customerMongoSchema);
const MetaModel = mongoose.models.AnnurMeta || mongoose.model('AnnurMeta', metaMongoSchema);

class AnnurStore {
  private data: StoreData;
  private useMongo = false;
  private initialized = false;

  constructor() {
    this.data = buildInitialSeed();
  }

  private readLocalFileIfExists(): StoreData | null {
    try {
      if (!fs.existsSync(DATA_FILE)) return null;
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as StoreData;
      if (parsed && Array.isArray(parsed.perfumes)) {
        const seed = buildInitialSeed();
        return {
          ...seed,
          ...parsed,
          settings: { ...seed.settings, ...(parsed.settings || {}) },
          subAdmins: parsed.subAdmins || [],
          permissionRequests: parsed.permissionRequests || [],
          telegramLogs: parsed.telegramLogs || [],
          perfumes: parsed.perfumes.map((p) => ({
            ...p,
            occasions: Array.isArray(p.occasions) ? p.occasions : ['sovga_uchun'],
            salesCount: p.salesCount ?? 15,
          })),
        };
      }
    } catch (err) {
      console.warn('[Store] Lokal JSON o‘qishda xatolik:', (err as Error).message);
    }
    return null;
  }

  async init() {
    if (this.initialized) return;
    const mongoUri = process.env.MONGO_URI?.trim();

    if (!mongoUri) {
      console.warn('⚠️ [Store] MONGO_URI topilmadi! Lokal JSON fayldan foydalanilmoqda.');
    } else {
      try {
        console.log('⏳ [Store] MongoDB Atlas ga ulanilmoqda...');
        await mongoose.connect(mongoUri, {
          maxPoolSize: 8,
          serverSelectionTimeoutMS: 10000,
        });
        this.useMongo = true;
        await this.syncFromMongoOrSeed();
        this.initialized = true;
        console.log('✅ [Store] MongoDB Atlas muvaffaqiyatli ulandi!');
        return;
      } catch (err) {
        console.error('❌ [Store] MongoDB ulanmadi! Sababi:', (err as Error).message);
        console.error('👉 Tekshiring: 1) Paroldagi @ # : belgilar URL-encode qilinganmi? 2) MongoDB Network Access da 0.0.0.0/0 ochiqmi?');
      }
    }

    const localData = this.readLocalFileIfExists();
    if (localData) {
      this.data = localData;
    } else {
      this.persistLocal();
    }
    this.initialized = true;
  }

  private async syncFromMongoOrSeed() {
    const meta = await MetaModel.findById('store_meta').lean();
    if (!meta) {
      // Agar lokal JSON fayl bor bo'lsa, o'shani bazaga ko'chiramiz, aks holda boshlang'ich seed
      const initial = this.readLocalFileIfExists() || buildInitialSeed();
      await MetaModel.create({
        _id: 'store_meta',
        settings: initial.settings,
        adminPasscodeHash: initial.adminPasscodeHash || '',
        ownerTelegramId: initial.ownerTelegramId || '',
        subAdmins: initial.subAdmins || [],
        permissionRequests: initial.permissionRequests || [],
        telegramLogs: (initial.telegramLogs || []).slice(0, 30),
        orderCounter: initial.orderCounter,
      });
      if (initial.categories.length) await CategoryModel.insertMany(initial.categories);
      if (initial.perfumes.length) await PerfumeModel.insertMany(initial.perfumes);
      if (initial.customers.length) await CustomerModel.insertMany(initial.customers);
      if (initial.orders.length) await OrderModel.insertMany(initial.orders);
      this.data = initial;
      console.log('📦 [Store] Boshlang‘ich ma’lumotlar MongoDB ga yuklandi.');
      return;
    }

    const [categories, perfumes, orders, customers] = await Promise.all([
      CategoryModel.find().sort({ sort: 1 }).lean(),
      PerfumeModel.find().sort({ brand: 1, name: 1 }).lean(),
      OrderModel.find().sort({ createdAt: -1 }).lean(),
      CustomerModel.find().sort({ totalSpent: -1 }).lean(),
    ]);

    const m = meta as unknown as {
      settings: StoreSettings;
      adminPasscodeHash?: string;
      ownerTelegramId?: string;
      subAdmins?: SubAdminRecord[];
      permissionRequests?: PermissionRequestRecord[];
      telegramLogs?: TelegramLogEntry[];
      orderCounter?: number;
    };

    this.data = {
      settings: m.settings,
      adminPasscodeHash: m.adminPasscodeHash || '',
      ownerTelegramId: m.ownerTelegramId || '',
      subAdmins: m.subAdmins || [],
      permissionRequests: m.permissionRequests || [],
      telegramLogs: m.telegramLogs || [],
      orderCounter: m.orderCounter || 1008,
      categories: categories as unknown as CategoryItem[],
      perfumes: perfumes as unknown as PerfumeItem[],
      orders: orders as unknown as OrderRecord[],
      customers: customers as unknown as CustomerRecord[],
    };
  }

  private persistLocal() {
    if (this.useMongo) return;
    try {
      const dir = path.dirname(DATA_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.data));
    } catch (err) {
      console.error('Lokal saqlash xatosi:', err);
    }
  }

  private async syncMeta() {
    if (this.useMongo) {
      await MetaModel.updateOne(
        { _id: 'store_meta' },
        {
          $set: {
            settings: this.data.settings,
            adminPasscodeHash: this.data.adminPasscodeHash,
            ownerTelegramId: this.data.ownerTelegramId,
            subAdmins: this.data.subAdmins,
            permissionRequests: this.data.permissionRequests,
            telegramLogs: this.data.telegramLogs,
            orderCounter: this.data.orderCounter,
          },
        }
      );
    }
    this.persistLocal();
  }

  getEngine(): 'mongodb' | 'local-compact' {
    return this.useMongo ? 'mongodb' : 'local-compact';
  }

  getAdminPasscodeHash(): string {
    return this.data.adminPasscodeHash || '';
  }

  getOwnerTelegramId(): string {
    return this.data.ownerTelegramId || '';
  }

  async setOwnerCredentials(telegramId: string, hash: string) {
    this.data.ownerTelegramId = telegramId;
    this.data.adminPasscodeHash = hash;
    await this.syncMeta();
  }

  getSubAdmins(): SubAdminRecord[] {
    return this.data.subAdmins;
  }

  getSubAdmin(telegramId: string): SubAdminRecord | undefined {
    return this.data.subAdmins.find((s) => s.telegramId === telegramId);
  }

  async upsertSubAdmin(record: SubAdminRecord): Promise<SubAdminRecord> {
    const idx = this.data.subAdmins.findIndex((s) => s.telegramId === record.telegramId);
    if (idx !== -1) {
      this.data.subAdmins[idx] = record;
    } else {
      this.data.subAdmins.unshift(record);
    }
    await this.syncMeta();
    return record;
  }

  async removeSubAdmin(telegramId: string): Promise<void> {
    this.data.subAdmins = this.data.subAdmins.filter((s) => s.telegramId !== telegramId);
    await this.syncMeta();
  }

  getPermissionRequests(): PermissionRequestRecord[] {
    return [...this.data.permissionRequests].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  async createPermissionRequest(
    telegramId: string,
    subAdminName: string,
    permission: AdminPermission
  ): Promise<PermissionRequestRecord> {
    const existing = this.data.permissionRequests.find(
      (r) =>
        r.telegramId === telegramId &&
        r.permission === permission &&
        r.status === 'pending'
    );
    if (existing) return existing;

    const req: PermissionRequestRecord = {
      id: `req_${Date.now().toString(36)}`,
      telegramId,
      subAdminName,
      permission,
      permissionLabel: PERMISSION_LABELS[permission] || permission,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    this.data.permissionRequests.unshift(req);
    this.data.permissionRequests = this.data.permissionRequests.slice(0, 50);
    await this.syncMeta();
    return req;
  }

  async resolvePermissionRequest(
    id: string,
    decision: 'approved' | 'rejected'
  ): Promise<PermissionRequestRecord> {
    const req = this.data.permissionRequests.find((r) => r.id === id);
    if (!req) throw new Error('So‘rov topilmadi.');
    req.status = decision;
    if (decision === 'approved') {
      const sub = this.data.subAdmins.find((s) => s.telegramId === req.telegramId);
      if (sub) {
        sub.permissions[req.permission] = true;
      }
    }
    await this.syncMeta();
    return req;
  }

  async addTelegramLog(entry: Omit<TelegramLogEntry, 'id' | 'createdAt'>) {
    this.data.telegramLogs.unshift({
      ...entry,
      id: `tg_${Date.now().toString(36)}`,
      createdAt: new Date().toISOString(),
    });
    this.data.telegramLogs = this.data.telegramLogs.slice(0, 30);
    if (this.useMongo) {
      await MetaModel.updateOne(
        { _id: 'store_meta' },
        { $set: { telegramLogs: this.data.telegramLogs } }
      ).catch(() => {});
    }
    this.persistLocal();
  }

  getTelegramLogs(): TelegramLogEntry[] {
    return this.data.telegramLogs;
  }

  getSettings(): StoreSettings {
    return this.data.settings;
  }

  async updateSettings(patch: Partial<StoreSettings>): Promise<StoreSettings> {
    this.data.settings = { ...this.data.settings, ...patch };
    await this.syncMeta();
    return this.data.settings;
  }

  getBranches(): BranchItem[] {
    return OFFICIAL_BRANCHES;
  }

  getCategories(): CategoryItem[] {
    return [...this.data.categories].sort((a, b) => a.sort - b.sort);
  }

  getPerfumes(): PerfumeItem[] {
    return this.data.perfumes;
  }

  getPerfume(id: string): PerfumeItem | undefined {
    return this.data.perfumes.find((p) => p.id === id);
  }

  async createPerfume(input: Omit<PerfumeItem, 'id' | 'createdAt'>): Promise<PerfumeItem> {
    const cleanCode = input.code.trim().toUpperCase().replace(/\s+/g, '').slice(0, 20);
    if (cleanCode && this.data.perfumes.some((p) => p.code.toUpperCase() === cleanCode)) {
      throw new Error(`"${cleanCode}" kodi allaqachon boshqa atirda mavjud!`);
    }
    const item: PerfumeItem = {
      ...input,
      id: `p_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
      code: cleanCode,
      salesCount: input.salesCount ?? 0,
      createdAt: new Date().toISOString(),
    };
    this.data.perfumes.unshift(item);
    if (this.useMongo) {
      await PerfumeModel.create(item);
    }
    this.persistLocal();
    return item;
  }

  async updatePerfume(id: string, patch: Partial<PerfumeItem>): Promise<PerfumeItem> {
    const idx = this.data.perfumes.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Atir topilmadi.');
    const nextCode =
      patch.code !== undefined
        ? patch.code.trim().toUpperCase().replace(/\s+/g, '').slice(0, 20)
        : this.data.perfumes[idx].code;
    if (
      nextCode &&
      this.data.perfumes.some((p) => p.id !== id && p.code.toUpperCase() === nextCode)
    ) {
      throw new Error(`"${nextCode}" kodi allaqachon boshqa atirda mavjud!`);
    }
    const updated: PerfumeItem = {
      ...this.data.perfumes[idx],
      ...patch,
      code: nextCode,
    };
    this.data.perfumes[idx] = updated;
    if (this.useMongo) {
      await PerfumeModel.updateOne({ id }, { $set: updated });
    }
    this.persistLocal();
    return updated;
  }

  async deletePerfume(id: string): Promise<void> {
    const before = this.data.perfumes.length;
    this.data.perfumes = this.data.perfumes.filter((p) => p.id !== id);
    if (this.data.perfumes.length === before) throw new Error('Atir topilmadi.');
    if (this.useMongo) {
      await PerfumeModel.deleteOne({ id });
    }
    this.persistLocal();
  }

  async importPerfumesFromRows(rows: ParsedExcelRow[], defaultCategory: string) {
    let created = 0;
    let updated = 0;

    for (const r of rows) {
      let category = defaultCategory;
      if (r.catText) {
        const kw = genderKeyword(r.catText);
        const match = this.data.categories.find((c) =>
          kw ? genderKeyword(c.name) === kw : c.name.toLowerCase() === r.catText.toLowerCase()
        );
        if (match) {
          category = match.name;
        } else {
          const newCat: CategoryItem = {
            cid: `cat_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 4)}`,
            name: r.catText.slice(0, 40),
            sort: this.data.categories.length + 1,
          };
          this.data.categories.push(newCat);
          if (this.useMongo) await CategoryModel.create(newCat).catch(() => {});
          category = newCat.name;
        }
      }

      const normCode = r.code.trim().toUpperCase().replace(/\s+/g, '');
      const existingIdx = normCode
        ? this.data.perfumes.findIndex((p) => p.code.toUpperCase() === normCode)
        : this.data.perfumes.findIndex(
            (p) =>
              p.name.toLowerCase() === r.name.toLowerCase() &&
              p.brand.toLowerCase() === r.brand.toLowerCase()
          );

      if (existingIdx !== -1) {
        const prev = this.data.perfumes[existingIdx];
        const next: PerfumeItem = {
          ...prev,
          name: r.name,
          brand: r.brand || prev.brand,
          category: r.catText ? category : prev.category,
          country: r.country || prev.country,
          gramPrice: r.gramPrice || prev.gramPrice,
          vp: { ...prev.vp, ...r.vp },
          occasions: r.occasions.length ? r.occasions : prev.occasions,
          top: r.top || prev.top,
          heart: r.heart || prev.heart,
          base: r.base || prev.base,
          description: r.description || prev.description,
          photo: r.photo || prev.photo,
          code: normCode || prev.code,
        };
        this.data.perfumes[existingIdx] = next;
        if (this.useMongo) await PerfumeModel.updateOne({ id: prev.id }, { $set: next });
        updated++;
      } else {
        const createdItem: PerfumeItem = {
          id: `p_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
          code: normCode,
          name: r.name,
          brand: r.brand,
          category,
          country: r.country,
          gramPrice: r.gramPrice,
          vp: r.vp,
          occasions: r.occasions.length ? r.occasions : ['sovga_uchun'],
          top: r.top,
          heart: r.heart,
          base: r.base,
          description: r.description,
          photo:
            r.photo ||
            (Object.keys(r.vp).some((k) => k.startsWith('r')) ? IMG_ROLLON : IMG_SPRAY),
          available: true,
          salesCount: 0,
          createdAt: new Date().toISOString(),
        };
        this.data.perfumes.unshift(createdItem);
        if (this.useMongo) await PerfumeModel.create(createdItem);
        created++;
      }
    }

    this.persistLocal();
    return { created, updated };
  }

  getOrders(customerId?: string): OrderRecord[] {
    const list = customerId
      ? this.data.orders.filter((o) => o.customerId === customerId)
      : this.data.orders;
    return [...list].sort((a, b) =>
      String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? ''))
    );
  }

  getOrder(orderId: string): OrderRecord | undefined {
    return this.data.orders.find((o) => o.orderId === orderId);
  }

  async createOrder(payload: {
    customerId: string;
    clientName: string;
    phone: string;
    address: string;
    locationCoords?: { lat: number; lng: number };
    branchId?: number;
    deliveryType: 'delivery' | 'pickup';
    paymentType: 'cash' | 'card' | 'click_payme';
    note?: string;
    items: { perfumeId: string; group: VariantGroup; grams: number; qty: number }[];
  }): Promise<OrderRecord> {
    if (!payload.items?.length) throw new Error("Savat bo'sh.");

    const verifiedItems: OrderLineItem[] = [];
    let subtotal = 0;

    for (const line of payload.items) {
      const qty = Math.floor(Number(line.qty));
      const group: VariantGroup = line.group === 'surtiladigan' ? 'surtiladigan' : 'sepiladigan';
      const minG = minGramsForGroup(group);
      const grams = Math.max(minG, Math.min(500, Math.round(Number(line.grams) || minG)));
      if (!Number.isFinite(qty) || qty <= 0 || qty > 50) continue;

      const perfume = this.getPerfume(line.perfumeId);
      if (!perfume || !perfume.available) continue;

      const unitPrice = calcGramPrice(perfume, group, grams);
      if (unitPrice <= 0) continue;

      const groupLabel = group === 'surtiladigan' ? 'Surtiladigan' : 'Sepiladigan';
      const title = `${perfume.code ? `[${perfume.code}] ` : ''}${[perfume.brand, perfume.name]
        .filter(Boolean)
        .join(' ')} — ${groupLabel} ${grams} gr`;

      verifiedItems.push({
        id: `${perfume.id}~${group[0]}~${grams}`,
        perfumeId: perfume.id,
        group,
        grams,
        name: title,
        price: unitPrice,
        qty,
      });
      subtotal += unitPrice * qty;
      perfume.salesCount = (perfume.salesCount || 0) + qty;
    }

    if (!verifiedItems.length) {
      throw new Error('Tanlangan mahsulotlar mavjud emas.');
    }

    const settings = this.data.settings;
    if (settings.minOrder > 0 && subtotal < settings.minOrder) {
      throw new Error(`Minimal buyurtma summasi ${settings.minOrder.toLocaleString()} so'm.`);
    }

    const deliveryFee =
      payload.deliveryType === 'pickup'
        ? 0
        : settings.freeDeliveryFrom > 0 && subtotal >= settings.freeDeliveryFrom
        ? 0
        : settings.deliveryFee;

    this.data.orderCounter += 1;
    const orderId = `ORD-${this.data.orderCounter}`;
    const now = new Date().toISOString();

    const paymentMap = {
      cash: 'Naqd pul',
      card: 'Karta orqali',
      click_payme: 'Click / Payme',
    };

    const branch = OFFICIAL_BRANCHES.find((b) => b.id === payload.branchId);
    const resolvedAddress =
      payload.deliveryType === 'pickup' && branch
        ? `${branch.city}, ${branch.title} (${branch.landmark}) — filialdan olib ketish`
        : payload.address;

    const order: OrderRecord = {
      orderId,
      customerId: payload.customerId,
      clientName: payload.clientName.trim().slice(0, 80),
      phone: payload.phone.trim().slice(0, 24),
      address: resolvedAddress.trim().slice(0, 220),
      locationCoords: payload.locationCoords,
      branchId: payload.branchId,
      deliveryType: payload.deliveryType,
      payment: paymentMap[payload.paymentType] || 'Naqd pul',
      paymentType: payload.paymentType,
      note: payload.note?.trim().slice(0, 200) || '',
      items: verifiedItems,
      subtotal,
      deliveryFee,
      total: subtotal + deliveryFee,
      status: 'accepted',
      courierName: payload.deliveryType === 'delivery' ? 'Tayinlanmoqda' : undefined,
      etaMinutes: payload.deliveryType === 'delivery' ? 45 : 15,
      timeline: [
        {
          status: 'accepted',
          label: 'Buyurtma qabul qilindi',
          timestamp: now,
          note: branch ? `${branch.city} (${branch.title}) filialiga yo'naltirildi` : undefined,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    this.data.orders.unshift(order);

    const existingCust = this.data.customers.find(
      (c) => c.customerId === payload.customerId || c.phone === order.phone
    );
    const cityGuess = branch?.city || (order.address.split(',')[0] || 'Samarqand').slice(0, 24);
    const earnedPoints = Math.floor(order.total / 1000);
    if (existingCust) {
      existingCust.name = order.clientName || existingCust.name;
      existingCust.phone = order.phone || existingCust.phone;
      existingCust.preferredBranchId = payload.branchId ?? existingCust.preferredBranchId;
      existingCust.ordersCount += 1;
      existingCust.totalSpent += order.total;
      existingCust.loyaltyPoints += earnedPoints;
      existingCust.lastOrderAt = now;
      if (this.useMongo) {
        await CustomerModel.updateOne(
          { customerId: existingCust.customerId },
          { $set: existingCust }
        );
      }
    } else {
      const newCust: CustomerRecord = {
        customerId: payload.customerId,
        name: order.clientName,
        phone: order.phone,
        city: cityGuess,
        preferredBranchId: payload.branchId,
        ordersCount: 1,
        totalSpent: order.total,
        loyaltyPoints: earnedPoints,
        lastOrderAt: now,
        createdAt: now,
      };
      this.data.customers.unshift(newCust);
      if (this.useMongo) await CustomerModel.create(newCust);
    }

    if (this.useMongo) {
      const bulkPerfumes = verifiedItems.map((item) => ({
        updateOne: {
          filter: { id: item.perfumeId },
          update: { $inc: { salesCount: item.qty } },
        },
      }));
      await Promise.all([
        OrderModel.create(order),
        MetaModel.updateOne({ _id: 'store_meta' }, { $set: { orderCounter: this.data.orderCounter } }),
        bulkPerfumes.length ? PerfumeModel.bulkWrite(bulkPerfumes) : Promise.resolve(),
      ]);
    }
    this.persistLocal();
    return order;
  }

  async updateOrderStatus(
    orderId: string,
    status: OrderStatus,
    patch?: { courierName?: string; courierPhone?: string; etaMinutes?: number; note?: string }
  ): Promise<OrderRecord> {
    const order = this.data.orders.find((o) => o.orderId === orderId);
    if (!order) throw new Error('Buyurtma topilmadi.');

    const labelMap: Record<OrderStatus, string> = {
      accepted: 'Buyurtma qabul qilindi',
      preparing: 'Atir tarozida quyilmoqda va qadoqlanmoqda',
      on_the_way: 'Kuryer yo‘lga chiqdi',
      delivered: 'Muvaffaqiyatli yetkazildi',
      cancelled: 'Buyurtma bekor qilindi',
    };

    const now = new Date().toISOString();
    order.status = status;
    order.updatedAt = now;
    if (patch?.courierName !== undefined) order.courierName = patch.courierName;
    if (patch?.courierPhone !== undefined) order.courierPhone = patch.courierPhone;
    if (patch?.etaMinutes !== undefined) order.etaMinutes = patch.etaMinutes;
    else if (status === 'delivered' || status === 'cancelled') order.etaMinutes = 0;
    else if (status === 'on_the_way' && !order.etaMinutes) order.etaMinutes = 25;

    order.timeline.push({
      status,
      label: labelMap[status],
      timestamp: now,
      note: patch?.note,
    });

    if (this.useMongo) {
      await OrderModel.updateOne({ orderId }, { $set: order });
    }
    this.persistLocal();
    return order;
  }

  getCustomers(): CustomerRecord[] {
    return [...this.data.customers].sort((a, b) => b.totalSpent - a.totalSpent);
  }

  getAnalytics(): AnalyticsSummary {
    const validOrders = this.data.orders.filter((o) => o.status !== 'cancelled');
    const totalRevenue = validOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);
    const totalOrders = this.data.orders.length;
    const activeOrders = this.data.orders.filter((o) =>
      ['accepted', 'preparing', 'on_the_way'].includes(o.status)
    ).length;
    const deliveredOrders = this.data.orders.filter((o) => o.status === 'delivered').length;
    const cancelledOrders = this.data.orders.filter((o) => o.status === 'cancelled').length;
    const avgOrderValue = validOrders.length ? totalRevenue / validOrders.length : 0;

    const toDateKey = (value: unknown): string => {
      if (!value) return '';
      if (typeof value === 'string') {
        const trimmed = value.trim();
        if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
        const parsed = new Date(trimmed);
        return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
      }
      if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10);
      }
      if (typeof value === 'number') {
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
      }
      return '';
    };

    const dayMap = new Map<string, { label: string; revenue: number; orders: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('uz-UZ', { day: '2-digit', month: 'short' });
      dayMap.set(key, { label, revenue: 0, orders: 0 });
    }
    for (const o of validOrders) {
      const key = toDateKey(o.createdAt);
      const bucket = key ? dayMap.get(key) : undefined;
      if (bucket) {
        bucket.revenue += Number(o.total) || 0;
        bucket.orders += 1;
      }
    }

    const catMap = new Map<string, { revenue: number; count: number }>();
    const varMap = new Map<string, { count: number; revenue: number }>();
    const prodMap = new Map<string, { name: string; code: string; units: number; revenue: number }>();

    for (const o of validOrders) {
      for (const line of o.items || []) {
        const p = this.getPerfume(line.perfumeId);
        const cat = p?.category || 'Boshqa';
        const cEntry = catMap.get(cat) || { revenue: 0, count: 0 };
        cEntry.revenue += (Number(line.price) || 0) * (Number(line.qty) || 0);
        cEntry.count += Number(line.qty) || 0;
        catMap.set(cat, cEntry);

        const groupLabel =
          line.group === 'surtiladigan'
            ? "Surtiladigan (Yog'li)"
            : 'Sepiladigan (Sprey)';
        const vEntry = varMap.get(groupLabel) || { count: 0, revenue: 0 };
        vEntry.count += Number(line.qty) || 0;
        vEntry.revenue += (Number(line.price) || 0) * (Number(line.qty) || 0);
        varMap.set(groupLabel, vEntry);

        const pKey = line.perfumeId;
        const pEntry = prodMap.get(pKey) || {
          name: p ? `${p.brand} ${p.name}`.trim() : line.name,
          code: p?.code || '—',
          units: 0,
          revenue: 0,
        };
        pEntry.units += Number(line.qty) || 0;
        pEntry.revenue += (Number(line.price) || 0) * (Number(line.qty) || 0);
        prodMap.set(pKey, pEntry);
      }
    }

    return {
      totalRevenue,
      totalOrders,
      activeOrders,
      deliveredOrders,
      cancelledOrders,
      avgOrderValue,
      totalCustomers: this.data.customers.length,
      dailyRevenue: Array.from(dayMap.entries()).map(([date, v]) => ({ date, ...v })),
      categoryShare: Array.from(catMap.entries()).map(([category, v]) => ({ category, ...v })),
      variantMix: Array.from(varMap.entries()).map(([group, v]) => ({ group, ...v })),
      topPerfumes: Array.from(prodMap.values())
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 8),
    };
  }

  getStorageStats(): StorageStats {
    const perfBytes = Buffer.byteLength(JSON.stringify(this.data.perfumes), 'utf8');
    const ordBytes = Buffer.byteLength(JSON.stringify(this.data.orders), 'utf8');
    const custBytes = Buffer.byteLength(JSON.stringify(this.data.customers), 'utf8');
    const catBytes = Buffer.byteLength(JSON.stringify(this.data.categories), 'utf8');
    const metaBytes = Buffer.byteLength(JSON.stringify(this.data.settings), 'utf8');
    const usedBytes = perfBytes + ordBytes + custBytes + catBytes + metaBytes;
    const avgOrderBytes = this.data.orders.length
      ? Math.max(450, Math.round(ordBytes / this.data.orders.length))
      : 650;
    const avgPerfBytes = this.data.perfumes.length
      ? Math.max(350, Math.round(perfBytes / this.data.perfumes.length))
      : 480;
    const remaining = Math.max(0, LIMIT_512MB - usedBytes);

    return {
      engine: this.getEngine(),
      limitBytes: LIMIT_512MB,
      usedBytes,
      usedMB: Number((usedBytes / (1024 * 1024)).toFixed(4)),
      usagePercent: Number(((usedBytes / LIMIT_512MB) * 100).toFixed(4)),
      collections: [
        { name: 'Atirlar katalogi', count: this.data.perfumes.length, bytes: perfBytes },
        { name: 'Buyurtmalar', count: this.data.orders.length, bytes: ordBytes },
        { name: 'Mijozlar bazasi', count: this.data.customers.length, bytes: custBytes },
        {
          name: 'Kategoriyalar & Sozlamalar',
          count: this.data.categories.length + 1,
          bytes: catBytes + metaBytes,
        },
      ],
      estimatedOrdersCapacity: Math.floor(remaining / avgOrderBytes),
      estimatedPerfumesCapacity: Math.floor(remaining / avgPerfBytes),
    };
  }

  async compactDatabase() {
    let trimmedDescriptions = 0;
    for (const p of this.data.perfumes) {
      let changed = false;
      if (p.description && p.description.length > 300) {
        p.description = p.description.slice(0, 300);
        changed = true;
      }
      if (p.photo && p.photo.startsWith('data:')) {
        p.photo = IMG_OUD;
        changed = true;
      }
      if (changed) {
        trimmedDescriptions++;
        if (this.useMongo) {
          await PerfumeModel.updateOne(
            { id: p.id },
            { $set: { description: p.description, photo: p.photo } }
          );
        }
      }
    }
    let prunedTimelines = 0;
    for (const o of this.data.orders) {
      if (o.status === 'delivered' && o.timeline.length > 4) {
        o.timeline = [o.timeline[0], o.timeline[o.timeline.length - 1]];
        prunedTimelines++;
        if (this.useMongo) {
          await OrderModel.updateOne({ orderId: o.orderId }, { $set: { timeline: o.timeline } });
        }
      }
    }
    this.persistLocal();
    return { trimmedDescriptions, prunedTimelines, stats: this.getStorageStats() };
  }
}

export const store = new AnnurStore();

import ExcelJS from 'exceljs';
import type {
  AnalyticsSummary,
  CustomerRecord,
  OrderRecord,
  PerfumeItem,
  VariantKey,
} from '../src/types/perfume.ts';

const VARIANT_BY_GRAM: Record<number, VariantKey> = {
  2: 'r2',
  3: 'r3',
  7: 'r7',
  5: 's5',
  10: 's10',
  30: 's30',
};

const MAX_ROWS = 5000;

const norm = (s: unknown) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[’‘ʻʼ'`´]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const ALIASES: Record<string, string[]> = {
  code: ['kod', 'kodi', 'code', 'artikul', 'код', 'артикул'],
  name: ['nomi', 'nom', 'atir', 'atir nomi', 'mahsulot nomi', 'name', 'название', 'наименование'],
  brand: ['brend', 'brand', 'бренд'],
  country: ['davlat', 'country', 'страна'],
  category: ['kategoriya', 'category', 'bolim', 'jins', 'категория'],
  description: ['tavsif', 'description', 'описание'],
  photo: ['rasm', 'rasm link', 'rasm (link)', 'foto', 'photo', 'image', 'url', 'ссылка', 'фото'],
  occasions: ['tadbir', 'tadbirlar', 'holat', 'occasions', 'tags'],
  top: ['yuqori', 'yuqori nota', 'yuqori notalar', 'top', 'top notes'],
  heart: ['orta', 'orta nota', 'orta notalar', 'heart', 'middle', 'middle notes'],
  base: ['baza', 'baza nota', 'baza notalar', 'base', 'base notes'],
};

function cellText(v: unknown): string {
  if (v == null || v instanceof Date) return '';
  if (typeof v === 'object') {
    const obj = v as Record<string, unknown>;
    if (Array.isArray(obj.richText)) {
      return obj.richText.map((r: { text?: string }) => r.text ?? '').join('').trim();
    }
    if (obj.hyperlink && typeof obj.hyperlink === 'string') return obj.hyperlink.trim();
    if (obj.result !== undefined) return cellText(obj.result);
    if (obj.text !== undefined) return cellText(obj.text);
    return '';
  }
  return String(v).trim();
}

function parsePrice(raw: unknown): number | null {
  let s = String(raw ?? '')
    .replace(/[\s\u00a0]/g, '')
    .replace(/[^\d.,]/g, '');
  s = s.replace(/[.,]\d{1,2}$/, '');
  const n = Number(s.replace(/[.,]/g, ''));
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function genderKeyword(t: string): 'erkak' | 'ayol' | 'unisex' | null {
  const n = String(t || '').toLowerCase();
  if (/unisex|унисекс/.test(n)) return 'unisex';
  if (/ayol|women|woman|female|жен/.test(n)) return 'ayol';
  if (/erkak|\bmen\b|\bmale\b|муж/.test(n)) return 'erkak';
  return null;
}

interface DetectedCols {
  vp: Partial<Record<VariantKey, number>>;
  gramPrice?: number;
  [key: string]: number | Partial<Record<VariantKey, number>> | undefined;
}

function detectColumns(cells: string[]): DetectedCols {
  const cols: DetectedCols = { vp: {} };
  cells.forEach((raw, idx) => {
    const h = norm(raw);
    if (!h) return;
    const g = h.match(/(\d+)\s*(?:gr|g|gram|gramm|гр|г)(?![a-zа-я])/);
    if (g) {
      const n = Number(g[1]);
      if (n === 1) cols.gramPrice = cols.gramPrice ?? idx;
      else if (VARIANT_BY_GRAM[n]) cols.vp[VARIANT_BY_GRAM[n]] = cols.vp[VARIANT_BY_GRAM[n]] ?? idx;
      return;
    }
    if (/gramm?\s*narx|gr\s*narx|narx\s*\/\s*gr|за грамм/.test(h)) {
      cols.gramPrice = cols.gramPrice ?? idx;
      return;
    }
    for (const [field, aliases] of Object.entries(ALIASES)) {
      if (
        cols[field] === undefined &&
        aliases.some((a) => h === a || h.startsWith(a + ' ') || h.startsWith(a + '('))
      ) {
        cols[field] = idx;
        break;
      }
    }
  });
  return cols;
}

export interface ParsedExcelRow {
  code: string;
  name: string;
  gramPrice: number;
  vp: Partial<Record<VariantKey, number>>;
  brand: string;
  country: string;
  description: string;
  photo: string;
  occasions: string[];
  top: string;
  heart: string;
  base: string;
  catText: string;
}

function sanitizeImageLink(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  if (s.startsWith('/src/assets/') || s.startsWith('/assets/')) return s.slice(0, 240);
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' || u.protocol === 'http:') return s.slice(0, 240);
  } catch {
    return '';
  }
  return '';
}

export async function parseCatalogWorkbook(buffer: Buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);

  const rows: ParsedExcelRow[] = [];
  const errors: string[] = [];
  const notes: string[] = [];

  wb.eachSheet((ws) => {
    const headerScan: { cols: DetectedCols | null; row: number } = { cols: null, row: 0 };

    ws.eachRow((row, n) => {
      if (headerScan.cols || n > 10) return;
      const values = (Array.isArray(row.values) ? row.values.slice(1) : []) as unknown[];
      const cells = values.map(cellText);
      const c = detectColumns(cells);
      const hasPriceCol = c.gramPrice !== undefined || Object.keys(c.vp).length > 0;
      if (c.name !== undefined && hasPriceCol) {
        headerScan.cols = c;
        headerScan.row = n;
      }
    });

    if (!headerScan.cols) {
      notes.push(`"${ws.name}" varag'ida sarlavha topilmadi (Nomi va gramm narxi ustunlari kerak).`);
      return;
    }

    const activeCols = headerScan.cols;
    const headerRow = headerScan.row;
    const sheetCat = genderKeyword(ws.name) ? ws.name : '';

    ws.eachRow((row, n) => {
      if (n <= headerRow || rows.length >= MAX_ROWS) return;
      const values = (Array.isArray(row.values) ? row.values.slice(1) : []) as unknown[];
      const cells = values.map(cellText);
      const get = (f: string) => {
        const idx = activeCols[f];
        return typeof idx === 'number' ? cells[idx] || '' : '';
      };

      const name = get('name');
      const code = get('code');
      if (!name && !code) return;

      const tag = `"${ws.name}", ${n}-qator`;
      if (!name) {
        errors.push(`${tag}: mahsulot nomi ko'rsatilmagan.`);
        return;
      }

      const gramPrice =
        activeCols.gramPrice === undefined ? 0 : parsePrice(cells[activeCols.gramPrice] || '') || 0;
      const vp: Partial<Record<VariantKey, number>> = {};
      for (const [k, idx] of Object.entries(activeCols.vp)) {
        if (typeof idx === 'number') {
          const p = parsePrice(cells[idx] || '');
          if (p) vp[k as VariantKey] = p;
        }
      }

      if (!gramPrice && !Object.keys(vp).length) {
        errors.push(`${tag} (${name.slice(0, 24)}): gramm narxi topilmadi.`);
        return;
      }

      const rawOcc = get('occasions')
        .split(/[,;|]/)
        .map((s) => s.trim())
        .filter(Boolean);

      rows.push({
        code: code.slice(0, 20),
        name: name.slice(0, 100),
        gramPrice,
        vp,
        brand: get('brand').slice(0, 60),
        country: get('country').slice(0, 40),
        description: get('description').slice(0, 300),
        photo: sanitizeImageLink(get('photo')),
        occasions: rawOcc,
        top: get('top').slice(0, 150),
        heart: get('heart').slice(0, 150),
        base: get('base').slice(0, 150),
        catText: get('category') || sheetCat,
      });
    });
  });

  return { rows, errors, notes };
}

export async function generateTemplateWorkbook(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ANNUR PARFUME';
  const ws = wb.addWorksheet('Atirlar Shablon');

  ws.columns = [
    { header: 'Kod', key: 'code', width: 10 },
    { header: 'Nomi', key: 'name', width: 28 },
    { header: 'Brend', key: 'brand', width: 22 },
    { header: 'Kategoriya', key: 'category', width: 20 },
    { header: '1 gr narxi', key: 'gramPrice', width: 15 },
    { header: 'Surtiladigan 2 gr', key: 'r2', width: 18 },
    { header: 'Surtiladigan 3 gr', key: 'r3', width: 18 },
    { header: 'Surtiladigan 7 gr', key: 'r7', width: 18 },
    { header: 'Sepiladigan 5 gr', key: 's5', width: 18 },
    { header: 'Sepiladigan 10 gr', key: 's10', width: 18 },
    { header: 'Sepiladigan 30 gr', key: 's30', width: 18 },
    { header: 'Davlat', key: 'country', width: 15 },
    { header: 'Rasm (Link)', key: 'photo', width: 34 },
    { header: 'Tadbirlar', key: 'occasions', width: 26 },
    { header: 'Yuqori notalar', key: 'top', width: 24 },
    { header: "O'rta notalar", key: 'heart', width: 24 },
    { header: 'Baza notalar', key: 'base', width: 24 },
    { header: 'Tavsif', key: 'description', width: 42 },
  ];

  const headerRow = ws.getRow(1);
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF18140E' },
    };
    cell.font = { color: { argb: 'FFD4AF37' }, bold: true, size: 11 };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });
  headerRow.height = 28;

  ws.addRow({
    code: 'A99',
    name: 'Sauvage Elixir',
    brand: 'Dior',
    category: 'Erkaklar atirlari',
    gramPrice: 22000,
    r2: 45000,
    r3: 65000,
    r7: 145000,
    s5: 110000,
    s10: 205000,
    s30: 560000,
    country: 'Fransiya',
    photo: 'https://example.com/sauvage-elixir.jpg',
    occasions: 'kechki_jiddiy, toy_tantana',
    top: 'Greyfurt, Dolchin, Muskat',
    heart: 'Lavanda',
    base: 'Sandal, Ambra, Patchouli',
    description: "Alyuminy idishdan aniq tarozida quyiladigan kuchli va uzoq saqlanuvchi ekstrakt.",
  });

  ws.addRow({
    code: 'B52',
    name: 'Black Opium Le Parfum',
    brand: 'Yves Saint Laurent',
    category: 'Ayollar atirlari',
    gramPrice: 20000,
    r2: 40000,
    r3: 58000,
    r7: 130000,
    s5: 95000,
    s10: 180000,
    s30: 490000,
    country: 'Fransiya',
    photo: '',
    occasions: 'kechki_jiddiy, sovga_uchun',
    top: 'Nok, Dolchin, Yashil mandarin',
    heart: 'Jasmin, Apelsin guli',
    base: 'Kofe, Vanil, Patchouli',
    description: 'Shirin vanil va qahva uyg‘unligidagi jozibador kechki ifor.',
  });

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

export async function generateSalesReportWorkbook(
  orders: OrderRecord[],
  perfumes: PerfumeItem[],
  customers: CustomerRecord[],
  analytics: AnalyticsSummary
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ANNUR PARFUME Analytics';

  const s1 = wb.addWorksheet('Umumiy Hisobot');
  s1.columns = [
    { header: "Ko'rsatkich", key: 'metric', width: 34 },
    { header: 'Qiymat', key: 'value', width: 26 },
  ];
  s1.getRow(1).font = { bold: true, color: { argb: 'FFD4AF37' } };
  s1.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF18140E' } };
  s1.addRows([
    { metric: 'Jami tushum (so‘m)', value: analytics.totalRevenue },
    { metric: 'Jami buyurtmalar soni', value: analytics.totalOrders },
    { metric: 'Faol buyurtmalar', value: analytics.activeOrders },
    { metric: 'Yetkazilgan buyurtmalar', value: analytics.deliveredOrders },
    { metric: 'Bekor qilingan buyurtmalar', value: analytics.cancelledOrders },
    { metric: "O'rtacha buyurtma cheki (so'm)", value: Math.round(analytics.avgOrderValue) },
    { metric: 'Jami mijozlar soni', value: analytics.totalCustomers },
    { metric: 'Katalogdagi atirlar soni', value: perfumes.length },
  ]);

  const s2 = wb.addWorksheet('Buyurtmalar');
  s2.columns = [
    { header: 'Buyurtma ID', key: 'orderId', width: 15 },
    { header: 'Sana', key: 'createdAt', width: 22 },
    { header: 'Mijoz', key: 'clientName', width: 22 },
    { header: 'Telefon', key: 'phone', width: 16 },
    { header: 'Turi', key: 'deliveryType', width: 14 },
    { header: 'Manzil', key: 'address', width: 34 },
    { header: "To'lov", key: 'payment', width: 18 },
    { header: 'Tarkib', key: 'itemsText', width: 42 },
    { header: 'Jami (so‘m)', key: 'total', width: 16 },
    { header: 'Holat', key: 'status', width: 16 },
  ];
  s2.getRow(1).font = { bold: true, color: { argb: 'FFD4AF37' } };
  s2.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF18140E' } };
  for (const o of orders) {
    s2.addRow({
      orderId: o.orderId,
      createdAt: new Date(o.createdAt).toLocaleString('uz-UZ'),
      clientName: o.clientName,
      phone: o.phone,
      deliveryType: o.deliveryType === 'pickup' ? 'Olib ketish' : 'Yetkazish',
      address: o.address,
      payment: o.payment,
      itemsText: o.items.map((i) => `${i.name} x${i.qty}`).join('; '),
      total: o.total,
      status: o.status,
    });
  }

  const s3 = wb.addWorksheet('Mahsulotlar Reytingi');
  s3.columns = [
    { header: 'Kod', key: 'code', width: 12 },
    { header: 'Atir nomi', key: 'name', width: 34 },
    { header: 'Sotilgan dona', key: 'units', width: 16 },
    { header: 'Tushum (so‘m)', key: 'revenue', width: 20 },
  ];
  s3.getRow(1).font = { bold: true, color: { argb: 'FFD4AF37' } };
  s3.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF18140E' } };
  s3.addRows(analytics.topPerfumes);

  const s4 = wb.addWorksheet('Mijozlar Bazasi');
  s4.columns = [
    { header: 'Mijoz', key: 'name', width: 24 },
    { header: 'Telefon', key: 'phone', width: 16 },
    { header: 'Shahar', key: 'city', width: 16 },
    { header: 'Buyurtmalar', key: 'ordersCount', width: 14 },
    { header: 'Jami xarid (so‘m)', key: 'totalSpent', width: 20 },
    { header: 'Ballar', key: 'loyaltyPoints', width: 12 },
  ];
  s4.getRow(1).font = { bold: true, color: { argb: 'FFD4AF37' } };
  s4.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF18140E' } };
  s4.addRows(customers);

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

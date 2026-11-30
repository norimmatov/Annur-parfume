import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './BranchLocationMap.css';
import { Crosshair, MapPin, Navigation, Store } from 'lucide-react';
import type { BranchItem } from '../types/perfume';
import { haversineDistanceKm } from '../types/perfume';

// Xarita: Leaflet + OpenStreetMap. API kalit talab qilinmaydi.
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

// Pin o'lchamlari (scale = 1 bo'lganda)
const PIN_W = 27;
const PIN_H = 43;

interface Coords {
  lat: number;
  lng: number;
}

interface BranchLocationMapProps {
  mode: 'branches' | 'checkout';
  branches: BranchItem[];
  selectedBranchId?: number;
  customerCoords?: Coords;
  onSelectBranch?: (branch: BranchItem) => void;
  onCustomerLocationChange?: (coords: Coords, snappedBranch: BranchItem | null) => void;
  heightClass?: string;
}

interface PinStyle {
  background: string;
  borderColor: string;
  glyphColor: string;
  scale: number;
}

function createPinIcon({ background, borderColor, glyphColor, scale }: PinStyle): L.DivIcon {
  const w = Math.round(PIN_W * scale);
  const h = Math.round(PIN_H * scale);
  const html =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${PIN_W} ${PIN_H}" ` +
    `style="display:block;overflow:visible;filter:drop-shadow(0 2px 3px rgba(0,0,0,0.35))" aria-hidden="true">` +
    `<path d="M13.5 .75C6.4 .75 .75 6.4 .75 13.4c0 9.2 12.75 28.85 12.75 28.85s12.75-19.65 12.75-28.85C26.25 6.4 20.6 .75 13.5 .75z" ` +
    `fill="${background}" stroke="${borderColor}" stroke-width="1.5"/>` +
    `<circle cx="13.5" cy="13.5" r="5" fill="${glyphColor}"/>` +
    `</svg>`;
  return L.divIcon({
    html,
    className: 'annur-pin',
    iconSize: [w, h],
    iconAnchor: [w / 2, h],
  });
}

interface BranchInfoProps {
  branch: BranchItem;
  mode: 'branches' | 'checkout';
  onClose: () => void;
  onAction: (branch: BranchItem) => void;
}

function BranchInfoContent({ branch, mode, onClose, onAction }: BranchInfoProps) {
  return (
    // Popup ichidagi bosish xaritaga o'tib ketmasligi kerak: aks holda tugma bosilib popup
    // yopilgach, Leaflet uni oddiy xarita bosishi deb hisoblab, mijoz pinini ko'chirib yuboradi.
    <div className="p-1 text-[#0B0A08] space-y-1.5" onClick={(e) => e.stopPropagation()}>
      <div className="text-[11px] font-bold uppercase tracking-wide text-[#8A6A12]">
        {branch.city} · Filial #{branch.id}
      </div>
      <div className="text-sm font-bold leading-snug">{branch.title}</div>
      <div className="text-xs text-[#443C31]">{branch.landmark}</div>
      <div className="text-[11px] font-mono text-[#5D5344]">
        {branch.hours} · {branch.phone}
      </div>
      <button
        type="button"
        onClick={() => {
          onAction(branch);
          onClose();
        }}
        className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-[#0B0A08] text-[#E8C96B] text-xs font-semibold"
      >
        {mode === 'checkout' ? 'Shu filialdan olib ketaman' : 'Filialni tanlash'}
      </button>
    </div>
  );
}

interface InnerMapProps {
  mode: 'branches' | 'checkout';
  branches: BranchItem[];
  selectedBranchId?: number;
  customerCoords?: Coords;
  onSelectBranch?: (branch: BranchItem) => void;
  onCustomerLocationChange?: (coords: Coords, snappedBranch: BranchItem | null) => void;
  heightClass: string;
}

function InnerLeafletMap({
  mode,
  branches,
  selectedBranchId,
  customerCoords,
  onSelectBranch,
  onCustomerLocationChange,
  heightClass,
}: InnerMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<L.Popup | null>(null);
  const customerMarkerRef = useRef<L.Marker | null>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const [tilesFailed, setTilesFailed] = useState(false);
  const [popupEl, setPopupEl] = useState<HTMLDivElement | null>(null);
  const [openBranchId, setOpenBranchId] = useState<number | null>(null);
  const [mapCenter, setMapCenter] = useState<Coords>(() => {
    const sel = branches.find((b) => b.id === selectedBranchId);
    if (customerCoords) return customerCoords;
    if (sel) return { lat: sel.lat, lng: sel.lng };
    return branches[0]
      ? { lat: branches[0].lat, lng: branches[0].lng }
      : { lat: 39.6542, lng: 66.9597 };
  });

  // Ota komponent har renderda yangi massiv bersa ham markerlar qayta yaratilmasin
  const branchesSig = JSON.stringify(branches);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stableBranches = useMemo(() => branches, [branchesSig]);

  const findNearestBranch = useCallback(
    (coords: Coords): { branch: BranchItem | null; distKm: number } => {
      let best: BranchItem | null = null;
      let minDist = Infinity;
      for (const b of branches) {
        const d = haversineDistanceKm(coords, { lat: b.lat, lng: b.lng });
        if (d < minDist) {
          minDist = d;
          best = b;
        }
      }
      return { branch: best, distKm: minDist };
    },
    [branches]
  );

  const handleSetCustomerCoords = useCallback(
    (coords: Coords) => {
      if (!onCustomerLocationChange) return;
      const { branch, distKm } = findNearestBranch(coords);
      const snapped = branch && distKm <= 0.25 ? branch : null;
      setMapCenter(coords);
      onCustomerLocationChange(coords, snapped);
    },
    [findNearestBranch, onCustomerLocationChange]
  );

  // Leaflet hodisalari doim eng yangi funksiya/koordinatani ishlatishi uchun
  const handleCoordsRef = useRef(handleSetCustomerCoords);
  const customerCoordsRef = useRef(customerCoords);
  useEffect(() => {
    handleCoordsRef.current = handleSetCustomerCoords;
    customerCoordsRef.current = customerCoords;
  });

  // 1) Xaritani yaratish
  useEffect(() => {
    const container = containerRef.current;
    if (tilesFailed || !container) return;

    let leafletMap: L.Map;
    try {
      leafletMap = L.map(container, {
        center: [mapCenter.lat, mapCenter.lng],
        zoom: mode === 'checkout' ? 13 : 7,
        zoomControl: false,
        attributionControl: false,
      });
    } catch {
      setTilesFailed(true);
      return;
    }

    L.control
      .zoom({
        position: 'bottomright',
        zoomInTitle: 'Yaqinlashtirish',
        zoomOutTitle: 'Uzoqlashtirish',
      })
      .addTo(leafletMap);
    L.control.attribution({ prefix: false, position: 'bottomleft' }).addTo(leafletMap);

    // Xarita plitkalari umuman yuklanmasa (internet yo'q va h.k.) — ro'yxatli zaxira ko'rinishga o'tamiz
    let loaded = 0;
    let errors = 0;
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION })
      .on('tileload', () => {
        loaded += 1;
      })
      .on('tileerror', () => {
        errors += 1;
        if (loaded === 0 && errors >= 6) setTilesFailed(true);
      })
      .addTo(leafletMap);

    const resizeObserver = new ResizeObserver(() => leafletMap.invalidateSize());
    resizeObserver.observe(container);

    setMap(leafletMap);
    return () => {
      resizeObserver.disconnect();
      leafletMap.remove();
      setMap(null);
    };
    // Xarita faqat bir marta yaratiladi (yoki zaxira rejimidan chiqqanda)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tilesFailed]);

  // 2) "branches" rejimida ochiq popup bo'lsa xarita markazi o'zgarmaydi
  const centerControlled = !(mode === 'branches' && openBranchId);
  useEffect(() => {
    if (!map || !centerControlled) return;
    const cur = map.getCenter();
    if (cur.lat === mapCenter.lat && cur.lng === mapCenter.lng) return;
    map.setView([mapCenter.lat, mapCenter.lng], map.getZoom(), { animate: false });
  }, [map, centerControlled, mapCenter.lat, mapCenter.lng]);

  useEffect(() => {
    if (mode === 'branches' && selectedBranchId) {
      const b = branches.find((x) => x.id === selectedBranchId);
      if (b) setMapCenter({ lat: b.lat, lng: b.lng });
    }
  }, [mode, selectedBranchId, branches]);

  // 3) Filial markerlari
  useEffect(() => {
    if (!map) return;
    const group = L.layerGroup().addTo(map);
    for (const branch of stableBranches) {
      const isSelected = selectedBranchId === branch.id;
      L.marker([branch.lat, branch.lng], {
        icon: createPinIcon({
          background: isSelected ? '#E8C96B' : '#14120F',
          borderColor: '#D4AF37',
          glyphColor: isSelected ? '#0B0A08' : '#E8C96B',
          scale: isSelected ? 1.2 : 1.0,
        }),
        title: `${branch.city} — ${branch.title}`,
      })
        .on('click', () => setOpenBranchId(branch.id))
        .addTo(group);
    }
    return () => {
      group.remove();
    };
  }, [map, stableBranches, selectedBranchId]);

  // 4) Filial ma'lumot oynasi (popup)
  const openBranch =
    openBranchId != null ? stableBranches.find((b) => b.id === openBranchId) : undefined;
  useEffect(() => {
    if (!map || openBranchId == null) return;
    const branch = stableBranches.find((b) => b.id === openBranchId);
    if (!branch) return;

    const el = document.createElement('div');
    const scale = selectedBranchId === branch.id ? 1.2 : 1.0;
    const popup = L.popup({
      maxWidth: 250,
      closeOnClick: false,
      autoClose: false,
      className: 'annur-info-window',
      offset: [0, 4 - Math.round(PIN_H * scale)],
    })
      .setLatLng([branch.lat, branch.lng])
      .setContent(el);

    let disposed = false;
    popup.on('remove', () => {
      if (!disposed) setOpenBranchId(null);
    });
    popup.openOn(map);
    popupRef.current = popup;
    setPopupEl(el);

    return () => {
      disposed = true;
      popup.remove();
      popupRef.current = null;
      setPopupEl(null);
    };
    // selectedBranchId faqat pin balandligi uchun o'qiladi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, openBranchId, stableBranches]);

  // popup ichiga React kontenti chizilgach, o'lchamini yangilaymiz
  useEffect(() => {
    popupRef.current?.update();
  }, [popupEl]);

  // 5) Mijoz joylashuvi (suriladigan yashil pin) — faqat "checkout" rejimida
  const showCustomerMarker = mode === 'checkout' && Boolean(customerCoords);
  useEffect(() => {
    const coords = customerCoordsRef.current;
    if (!map || !showCustomerMarker || !coords) return;
    const marker = L.marker([coords.lat, coords.lng], {
      draggable: true,
      zIndexOffset: 1000,
      title: 'Sizning manzilingiz (surishingiz mumkin)',
      icon: createPinIcon({
        background: '#22C55E',
        borderColor: '#0B0A08',
        glyphColor: '#0B0A08',
        scale: 1.15,
      }),
    });
    marker.on('dragend', () => {
      const latLng = marker.getLatLng().wrap();
      handleCoordsRef.current({
        lat: Number(latLng.lat.toFixed(6)),
        lng: Number(latLng.lng.toFixed(6)),
      });
    });
    marker.addTo(map);
    customerMarkerRef.current = marker;
    return () => {
      marker.remove();
      customerMarkerRef.current = null;
    };
  }, [map, showCustomerMarker]);

  useEffect(() => {
    const marker = customerMarkerRef.current;
    if (!marker || !customerCoords) return;
    const cur = marker.getLatLng();
    if (cur.lat !== customerCoords.lat || cur.lng !== customerCoords.lng) {
      marker.setLatLng([customerCoords.lat, customerCoords.lng]);
    }
  }, [map, showCustomerMarker, customerCoords?.lat, customerCoords?.lng]);

  // 6) Xaritani bosib joylashuvni belgilash — faqat "checkout" rejimida
  useEffect(() => {
    if (!map || mode !== 'checkout') return;
    const onMapClick = (e: L.LeafletMouseEvent) => {
      const latLng = e.latlng.wrap();
      handleCoordsRef.current({
        lat: Number(latLng.lat.toFixed(6)),
        lng: Number(latLng.lng.toFixed(6)),
      });
    };
    map.on('click', onMapClick);
    return () => {
      map.off('click', onMapClick);
    };
  }, [map, mode]);

  if (tilesFailed) {
    return (
      <FallbackBranchMap
        mode={mode}
        branches={branches}
        selectedBranchId={selectedBranchId}
        customerCoords={customerCoords}
        onSelectBranch={onSelectBranch}
        onCustomerLocationChange={onCustomerLocationChange}
        heightClass={heightClass}
        reason="Xarita yuklanmadi — quyidan filial yoki koordinatani tanlashingiz mumkin."
      />
    );
  }

  return (
    <div className={`relative isolate w-full ${heightClass} rounded-2xl overflow-hidden border border-[#2C251C] bg-[#0D0B09]`}>
      <div ref={containerRef} className="annur-leaflet absolute inset-0" />
      {popupEl &&
        openBranch &&
        createPortal(
          <BranchInfoContent
            branch={openBranch}
            mode={mode}
            onClose={() => setOpenBranchId(null)}
            onAction={(b) => {
              if (mode === 'checkout' && onCustomerLocationChange) {
                const coords = { lat: b.lat, lng: b.lng };
                setMapCenter(coords);
                onCustomerLocationChange(coords, b);
              }
              onSelectBranch?.(b);
            }}
          />,
          popupEl
        )}
    </div>
  );
}

function FallbackBranchMap({
  mode,
  branches,
  selectedBranchId,
  customerCoords,
  onSelectBranch,
  onCustomerLocationChange,
  heightClass,
  reason,
}: InnerMapProps & { reason?: string }) {
  return (
    <div
      className={`w-full ${heightClass} rounded-2xl border border-[#2C251C] bg-[#120F0C] p-4 flex flex-col justify-between gap-3 overflow-y-auto`}
    >
      <div className="flex items-center justify-between gap-2 text-xs text-[#D4AF37]">
        <span className="flex items-center gap-1.5 font-medium">
          <MapPin className="w-4 h-4 shrink-0" />
          <span>{reason || 'ANNUR PARFUME filiallari va GPS nuqtalari'}</span>
        </span>
        {customerCoords && (
          <span className="font-mono text-[11px] text-[#86EFAC] tabular-nums">
            {customerCoords.lat.toFixed(4)}, {customerCoords.lng.toFixed(4)}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {branches.map((b) => {
          const active = selectedBranchId === b.id;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                if (mode === 'checkout' && onCustomerLocationChange) {
                  onCustomerLocationChange({ lat: b.lat, lng: b.lng }, b);
                }
                onSelectBranch?.(b);
              }}
              className={`p-2.5 rounded-xl border text-left transition-colors ${
                active
                  ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#FAF6EE]'
                  : 'bg-[#181511] border-[#28221A] text-[#BFB5A4] hover:border-[#D4AF37]/50'
              }`}
            >
              <div className="text-[11px] font-mono text-[#D4AF37]">
                0{b.id} · {b.city}
              </div>
              <div className="text-xs font-semibold text-[#FAF6EE] truncate">{b.title}</div>
              <div className="text-[11px] text-[#9E9382] truncate">{b.landmark}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function BranchLocationMap({
  mode,
  branches,
  selectedBranchId,
  customerCoords,
  onSelectBranch,
  onCustomerLocationChange,
  heightClass = mode === 'branches' ? 'h-[360px] sm:h-[420px]' : 'h-[260px]',
}: BranchLocationMapProps) {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  const nearestInfo = useMemo(() => {
    if (!customerCoords || !branches.length) return null;
    let best = branches[0];
    let minD = Infinity;
    for (const b of branches) {
      const d = haversineDistanceKm(customerCoords, { lat: b.lat, lng: b.lng });
      if (d < minD) {
        minD = d;
        best = b;
      }
    }
    return { branch: best, distKm: minD };
  }, [customerCoords, branches]);

  const handleUseMyGps = () => {
    setGeoError('');
    if (!navigator.geolocation) {
      setGeoError("Qurilmada GPS qo'llab-quvvatlanmaydi. Xaritadan nuqta tanlang.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        let snapped: BranchItem | null = null;
        for (const b of branches) {
          if (haversineDistanceKm(coords, { lat: b.lat, lng: b.lng }) <= 0.25) {
            snapped = b;
            break;
          }
        }
        onCustomerLocationChange?.(coords, snapped);
        setLocating(false);
      },
      () => {
        setLocating(false);
        setGeoError("GPS ruxsati berilmadi. Xaritani bosib manzilingizni belgilang.");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-2.5">
      {mode === 'checkout' && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={locating}
            onClick={handleUseMyGps}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#1C1812] border border-[#D4AF37]/60 hover:bg-[#D4AF37]/15 text-xs font-semibold text-[#E8C96B] flex items-center gap-1.5"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>{locating ? 'Aniqlanmoqda...' : 'Hozirgi joylashuvimni aniqlash (GPS)'}</span>
          </button>

          {nearestInfo && (
            <span className="text-[11px] text-[#A39887] font-mono tabular-nums flex items-center gap-1">
              <Navigation className="w-3 h-3 text-[#D4AF37]" />
              <span>
                Eng yaqin filial: {nearestInfo.branch.title} ({nearestInfo.distKm.toFixed(2)} km)
              </span>
            </span>
          )}
        </div>
      )}

      <InnerLeafletMap
        mode={mode}
        branches={branches}
        selectedBranchId={selectedBranchId}
        customerCoords={customerCoords}
        onSelectBranch={onSelectBranch}
        onCustomerLocationChange={onCustomerLocationChange}
        heightClass={heightClass}
      />

      {mode === 'checkout' && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9E9382]">
          <span className="flex items-center gap-1">
            <Store className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>
              Yashil belgini suring yoki xaritani bosing. Filial ustiga olib borsangiz olib ketish
              avtomatik tanlanadi.
            </span>
          </span>
          {geoError && <span className="text-[#FBBF24]">{geoError}</span>}
        </div>
      )}
    </div>
  );
}

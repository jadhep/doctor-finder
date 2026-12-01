import { SPECIALTIES } from "@/lib/specialties";
import { INDONESIA_CITIES } from "@/lib/indonesia-cities";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Phone, MapPin, ExternalLink, Download, Search, FileSpreadsheet, Stethoscope, Copy, Check, MessageCircle, Map as MapIcon, Building2, Activity, History, X, Trash2 } from "lucide-react";
import * as XLSX from "xlsx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { searchPlaces, type Place } from "@/lib/places.functions";
import { waLink } from "@/lib/wa";
import { BroadcastPanel } from "@/components/BroadcastPanel";
import { AccountGate } from "@/components/AccountGate";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Pencari Kontak Praktek Dokter — Google Maps" },
      {
        name: "description",
        content:
          "Cari nomor telepon & alamat Praktek Dokter Mandiri di kota mana pun dari Google Maps, lalu export ke CSV.",
      },
      { property: "og:title", content: "Pencari Kontak Praktek Dokter & Klinik" },
      { property: "og:description", content: "Direktori kontak fasilitas kesehatan dari Google Maps, ekspor ke Excel/CSV." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const PRESETS: Record<string, string[]> = {
  Depok: [
    "Beji", "Pancoran Mas", "Cipayung", "Sukmajaya", "Cilodong",
    "Cimanggis", "Tapos", "Sawangan", "Bojongsari", "Limo", "Cinere",
  ],
  Jakarta: [
    "Jakarta Pusat", "Jakarta Utara", "Jakarta Barat", "Jakarta Selatan", "Jakarta Timur",
  ],
  Bandung: ["Coblong", "Cidadap", "Sukajadi", "Cicendo", "Bandung Wetan", "Lengkong", "Antapani"],
  Bogor: ["Bogor Tengah", "Bogor Utara", "Bogor Selatan", "Bogor Timur", "Bogor Barat", "Tanah Sareal"],
};

const HISTORY_KEY = "faskes_search_history";
const MAX_HISTORY = 8;

function normalizeCityLabel(value: string) {
  return value.replace(/^(Kabupaten Administrasi|Kabupaten|Kota Administrasi|Kota)\s+/i, "").trim().toLocaleLowerCase("id-ID");
}

interface HistoryItem {
  query: string;
  area: string;
  subAreas: string;
  ts: number;
}

function loadHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((h) => h && h.query && h.area) : [];
  } catch {
    return [];
  }
}

function PlaceCard({ p, selected, onToggle }: { p: Place; selected: boolean; onToggle: () => void }) {
  const canWa = !!(p.telepon && waLink(p.telepon));
  const [copied, setCopied] = useState(false);
  const wa = p.telepon ? waLink(p.telepon) : null;
  const copy = async () => {
    await navigator.clipboard.writeText(p.telepon);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.nama + " " + p.alamat)}&query_place_id=${p.id}`;
  return (
    <div className="group rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggle}
            disabled={!canWa}
            aria-label={`Pilih ${p.nama}`}
            className="mt-3 size-4 shrink-0 accent-primary disabled:opacity-30"
          />
          <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
            <Building2 className="size-5" />
          </div>
          <div className="min-w-0">
            <div className="font-semibold leading-snug">{p.nama}</div>
            {p.alamat && (
              <div className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
                <MapPin className="mt-0.5 size-3.5 shrink-0" />
                <span>{p.alamat}</span>
              </div>
            )}
          </div>
        </div>
        {p.telepon ? (
          <span className="shrink-0 rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-medium text-success">Ada Kontak</span>
        ) : (
          <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">Tanpa Telepon</span>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 pl-13">
        {p.telepon && (
          <>
            <a href={`tel:${p.telepon.replace(/\s+/g, "")}`} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90">
              <Phone className="size-3.5" /> {p.telepon}
            </a>
            <Button size="sm" variant="outline" onClick={copy}>
              {copied ? <><Check className="text-success" /> Tersalin!</> : <><Copy /> Salin</>}
            </Button>
            {wa && (
              <Button size="sm" variant="outline" asChild>
                <a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle className="text-success" /> WhatsApp</a>
              </Button>
            )}
          </>
        )}
        <Button size="sm" variant="ghost" asChild>
          <a href={maps} target="_blank" rel="noreferrer"><MapIcon /> Maps</a>
        </Button>
        {p.website && (
          <Button size="sm" variant="ghost" asChild>
            <a href={p.website} target="_blank" rel="noreferrer"><ExternalLink /> Website</a>
          </Button>
        )}
      </div>
    </div>
  );
}

function mapsUrl(p: Place) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.nama + " " + p.alamat)}&query_place_id=${p.id}`;
}

function waUrl(p: Place) {
  return p.telepon ? waLink(p.telepon) ?? "" : "";
}

function toCsv(rows: Place[]): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const head = ["Nama", "Alamat", "Telepon", "WhatsApp", "Website", "Google Maps"].map(esc).join(",");
  const body = rows.map((r) => [r.nama, r.alamat, r.telepon, waUrl(r), r.website, mapsUrl(r)].map(esc).join(","));
  return [head, ...body].join("\n");
}

function Index() {
  return (
    <AccountGate>
      <SearchDashboard />
    </AccountGate>
  );
}

function SearchDashboard() {
  const fn = useServerFn(searchPlaces);
  const [query, setQuery] = useState("Praktek Dokter Mandiri");
  const [area, setArea] = useState("Depok");
  const [subAreasText, setSubAreasText] = useState(PRESETS.Depok.join(", "));
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const selectedCity = useMemo(
    () => INDONESIA_CITIES.flatMap((region) => region.cities).find((city) => city === area || normalizeCityLabel(city) === normalizeCityLabel(area)) ?? "",
    [area],
  );

  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  const saveHistory = (item: Omit<HistoryItem, "ts">) => {
    const next: HistoryItem[] = [
      { ...item, ts: Date.now() },
      ...history.filter((h) => !(h.query === item.query && h.area === item.area)),
    ].slice(0, MAX_HISTORY);
    setHistory(next);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      // storage penuh / privat — abaikan
    }
  };

  const removeHistory = (h: HistoryItem) => {
    const next = history.filter((x) => x.ts !== h.ts);
    setHistory(next);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      // abaikan
    }
  };

  const clearHistory = () => {
    setHistory([]);
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch {
      // abaikan
    }
  };

  const [mode, setMode] = useState<"hemat" | "lengkap">("hemat");
  const mutation = useMutation({
    mutationFn: async (input?: { query?: string; area?: string; subAreasText?: string; refresh?: boolean }) => {
      const q = (input?.query ?? query).trim();
      const a = (input?.area ?? area).trim();
      const s = input?.subAreasText ?? subAreasText;
      const subAreas = s
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
      const result = await fn({
        data: {
          query: q,
          area: a,
          subAreas,
          maxPages: mode === "hemat" ? 1 : 3,
          refresh: input?.refresh ?? false,
        },
      });
      saveHistory({ query: q, area: a, subAreas: s });
      return result;
    },
  });

  const runFromHistory = (h: HistoryItem) => {
    setQuery(h.query);
    setArea(h.area);
    setSubAreasText(h.subAreas);
    mutation.mutate({ query: h.query, area: h.area, subAreasText: h.subAreas });
  };

  const places = mutation.data?.places ?? [];
  const withPhone = useMemo(() => places.filter((p) => p.telepon).length, [places]);
  const withoutWebsite = useMemo(() => places.filter((p) => !p.website).length, [places]);
  const [filterTab, setFilterTab] = useState<"all" | "phone" | "no-website">("all");
  const shown = useMemo(() => {
    if (filterTab === "phone") return places.filter((p) => p.telepon);
    if (filterTab === "no-website") return places.filter((p) => !p.website);
    return places;
  }, [places, filterTab]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showBroadcast, setShowBroadcast] = useState(false);
  useEffect(() => {
    setSelected(new Set());
    setShowBroadcast(false);
  }, [mutation.data]);
  const waAble = useMemo(() => places.filter((p) => p.telepon && waLink(p.telepon)), [places]);
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const selectedPlaces = useMemo(() => places.filter((p) => selected.has(p.id)), [places, selected]);

  const applyPreset = (key: string) => {
    setArea(key);
    setSubAreasText(PRESETS[key].join(", "));
  };

  const fileBase = () => `kontak_${area.toLowerCase().replace(/\s+/g, "_") || "hasil"}`;

  const downloadCsv = () => {
    const blob = new Blob([toCsv(places)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileBase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadXlsx = () => {
    const rows = places.map((p) => ({
      Nama: p.nama,
      Alamat: p.alamat,
      Telepon: p.telepon,
      WhatsApp: waUrl(p),
      Website: p.website,
      "Google Maps": mapsUrl(p),
    }));
    const ws = XLSX.utils.json_to_sheet(rows, { header: ["Nama", "Alamat", "Telepon", "WhatsApp", "Website", "Google Maps"] });
    ws["!cols"] = [{ wch: 40 }, { wch: 60 }, { wch: 20 }, { wch: 35 }, { wch: 40 }, { wch: 50 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Kontak");
    XLSX.writeFile(wb, `${fileBase()}.xlsx`);
  };

  const pill = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm transition-colors ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary hover:text-primary"}`;

  return (
    <div className="min-h-screen bg-background">
      <section className="bg-hero text-primary-foreground">
        <div className="container mx-auto max-w-5xl px-4 pb-24 pt-10">
          <div className="flex items-center gap-2 text-sm font-medium opacity-90">
            <span className="grid size-8 place-items-center rounded-lg bg-primary-foreground/15"><Stethoscope className="size-4" /></span>
            Direktori Faskes
            <span className="ml-2 inline-flex items-center gap-1.5 rounded-full bg-primary-foreground/15 px-2.5 py-0.5 text-xs">
              <span className="size-1.5 rounded-full bg-primary-foreground" /> Google Maps aktif
            </span>
          </div>
          <h1 className="mt-6 text-3xl font-bold tracking-tight md:text-4xl">Cari Kontak Fasilitas Kesehatan</h1>
          <p className="mt-2 max-w-2xl opacity-90">Temukan nomor telepon & alamat fasilitas kesehatan di kota mana pun, lalu hubungi atau ekspor dalam hitungan detik.</p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs opacity-90">
            <span className="rounded-full bg-primary-foreground/15 px-2.5 py-1">1. Cari di Maps</span>
            <span className="rounded-full bg-primary-foreground/15 px-2.5 py-1">2. Filter Kontak</span>
            <span className="rounded-full bg-primary-foreground/15 px-2.5 py-1">3. Ekspor Excel/CSV</span>
          </div>
        </div>
      </section>

      <div className="container mx-auto -mt-16 max-w-5xl px-4 pb-12">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft md:p-6 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="query">Jenis fasilitas / kata kunci</Label>
            <select
              aria-label="Pilih spesialisasi"
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              value={SPECIALTIES.some((g) => g.items.includes(query)) ? query : ""}
              onChange={(e) => e.target.value && setQuery(e.target.value)}
            >
              <option value="">— Pilih spesialisasi (atau ketik bebas di bawah) —</option>
              {SPECIALTIES.map((g) => (
                <optgroup key={g.group} label={g.group}>
                  {g.items.map((it) => <option key={it} value={it}>{it}</option>)}
                </optgroup>
              ))}
            </select>
            <Input id="query" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Praktek Dokter Mandiri" />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="area">Kota</Label>
              <select
                aria-label="Pilih kabupaten atau kota"
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                value={selectedCity}
                onChange={(e) => {
                  if (e.target.value) {
                    setArea(e.target.value);
                    setSubAreasText("");
                  }
                }}
              >
                <option value="">— Pilih kabupaten/kota (38 provinsi) —</option>
                {INDONESIA_CITIES.map((region) => (
                  <optgroup key={region.province} label={region.province}>
                    {region.cities.map((city) => <option key={city} value={city}>{city}</option>)}
                  </optgroup>
                ))}
              </select>
              <Input id="area" value={area} onChange={(e) => setArea(e.target.value)} placeholder="Depok" />
              <div className="flex flex-wrap gap-2 pt-1">
                {Object.keys(PRESETS).map((k) => (
                  <button key={k} type="button" className={pill(area === k)} onClick={() => applyPreset(k)}>{k}</button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="subareas">Kecamatan (opsional, pisahkan koma)</Label>
              <Input id="subareas" value={subAreasText} onChange={(e) => setSubAreasText(e.target.value)} placeholder="Beji, Pancoran Mas, ..." />
              <p className="text-xs text-muted-foreground">Lebih banyak kecamatan = cakupan lebih luas, waktu lebih lama.</p>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Jumlah hasil</Label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={pill(mode === "hemat")} onClick={() => setMode("hemat")}>Mode Hemat (~20 hasil)</button>
              <button type="button" className={pill(mode === "lengkap")} onClick={() => setMode("lengkap")}>Mode Lengkap (~60 hasil)</button>
            </div>
            <p className="text-xs text-muted-foreground">Pencarian yang sama dalam 30 hari diambil dari simpanan, tanpa memakai kredit.</p>
          </div>
          <Button size="lg" className="w-full md:w-auto" onClick={() => mutation.mutate(undefined)} disabled={mutation.isPending || !query.trim() || !area.trim()}>
            {mutation.isPending ? <><Loader2 className="animate-spin" /> Mencari fasilitas...</> : <><Search /> Cari Kontak</>}
          </Button>
          {mutation.isError && <p className="text-sm text-destructive">Gagal: {(mutation.error as Error).message}</p>}

          {history.length > 0 && (
            <div className="space-y-2 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                  <History className="size-4" /> Riwayat Pencarian
                </div>
                <button
                  type="button"
                  onClick={clearHistory}
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-destructive"
                >
                  <Trash2 className="size-3.5" /> Hapus semua
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {history.map((h) => (
                  <span
                    key={h.ts}
                    className="group inline-flex items-center gap-1 rounded-full border border-border bg-card text-sm transition-colors hover:border-primary"
                  >
                    <button
                      type="button"
                      onClick={() => runFromHistory(h)}
                      className="py-1 pl-3 pr-1 text-foreground transition-colors hover:text-primary"
                      title={h.subAreas ? `Kecamatan: ${h.subAreas}` : undefined}
                    >
                      {h.query} · {h.area}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeHistory(h)}
                      aria-label={`Hapus riwayat ${h.query} di ${h.area}`}
                      className="mr-1.5 rounded-full p-0.5 text-muted-foreground transition-colors hover:text-destructive"
                    >
                      <X className="size-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {mutation.isPending && (
          <div className="mt-8 grid gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-xl border border-border bg-card p-4">
                <div className="h-4 w-1/3 rounded bg-muted" />
                <div className="mt-3 h-3 w-2/3 rounded bg-muted" />
                <div className="mt-4 h-7 w-40 rounded bg-muted" />
              </div>
            ))}
          </div>
        )}

        {!mutation.isPending && places.length > 0 && (
          <div className="mt-8 space-y-4">
            {mutation.data?.cached && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm">
                <span className="text-muted-foreground">
                  Hasil dari simpanan ({new Date(mutation.data.cachedAt).toLocaleDateString("id-ID")}) — tanpa biaya kredit.
                </span>
                <Button size="sm" variant="outline" onClick={() => mutation.mutate({ refresh: true })}>Segarkan data</Button>
              </div>
            )}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Faskes ditemukan", value: places.length, icon: Building2 },
                { label: "Punya telepon", value: withPhone, icon: Phone },
                { label: "Ketersediaan kontak", value: `${Math.round((withPhone / places.length) * 100)}%`, icon: Activity },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-border bg-card p-4">
                  <s.icon className="size-4 text-primary" />
                  <div className="mt-2 text-2xl font-bold">{s.value}</div>
                  <div className="text-xs text-muted-foreground">{s.label}</div>
                </div>
              ))}
            </div>
            <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/90 px-4 py-3 backdrop-blur">
              <div className="flex flex-wrap gap-2">
                <button type="button" className={pill(filterTab === "all")} onClick={() => setFilterTab("all")}>Semua ({places.length})</button>
                <button type="button" className={pill(filterTab === "phone")} onClick={() => setFilterTab("phone")}>Ada Telepon ({withPhone})</button>
                <button type="button" className={pill(filterTab === "no-website")} onClick={() => setFilterTab("no-website")}>Belum Ada Website ({withoutWebsite})</button>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={downloadCsv}><Download /> CSV</Button>
                <Button size="sm" onClick={downloadXlsx}><FileSpreadsheet /> Excel</Button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3 text-sm">
              <span className="font-medium">{selected.size} kontak dipilih</span>
              <Button size="sm" variant="outline" onClick={() => setSelected(new Set(waAble.map((p) => p.id)))}>Pilih semua WA ({waAble.length})</Button>
              {selected.size > 0 && <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Batal pilih</Button>}
              <Button size="sm" className="ml-auto" disabled={selected.size === 0} onClick={() => setShowBroadcast(true)}>
                <MessageCircle /> Kirim WhatsApp
              </Button>
            </div>
            {showBroadcast && selectedPlaces.length > 0 && (
              <BroadcastPanel contacts={selectedPlaces} area={area} onClose={() => setShowBroadcast(false)} />
            )}
            <div className="grid gap-3">
              {shown.length > 0 ? shown.map((p) => <PlaceCard key={p.id} p={p} selected={selected.has(p.id)} onToggle={() => toggle(p.id)} />) : (
                <p className="py-6 text-center text-sm text-muted-foreground">Tidak ada hasil yang sesuai dengan filter ini.</p>
              )}
            </div>
          </div>
        )}

        {!mutation.isPending && mutation.isSuccess && places.length === 0 && (
          <p className="mt-8 text-center text-muted-foreground">Tidak ada hasil. Coba ubah kata kunci atau kota.</p>
        )}
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Building2, MapPin, Phone, Search, Star } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { HospitalType } from '../types';
import { Button, Card } from '../components/ui/Primitives';
import { estimateQuickAutoMinutes } from '../services/travel';

export function DirectoryPage({ onOpenBooking }: { onOpenBooking: (hospitalId: string) => void }) {
  const { hospitals, userLocation, navigate } = useApp();
  const [search, setSearch] = useState('');
  const [selectedArea, setSelectedArea] = useState('All');
  const [selectedType, setSelectedType] = useState<'All' | HospitalType>('All');
  const [erOnly, setErOnly] = useState(false);
  const [letter, setLetter] = useState('All');

  const areaCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const h of hospitals) {
      map.set(h.area, (map.get(h.area) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [hospitals]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...hospitals]
      .filter((h) => {
        if (selectedArea !== 'All' && h.area !== selectedArea) return false;
        if (selectedType !== 'All' && h.type !== selectedType) return false;
        if (erOnly && h.emergencyStatus !== 'Confirmed 24x7') return false;
        if (letter !== 'All' && !h.name.toUpperCase().startsWith(letter)) return false;
        if (q && !`${h.name} ${h.area} ${h.address}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [hospitals, search, selectedArea, selectedType, erOnly, letter]);

  const alphabet = ['All', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-strong tracking-tight">All Pune Hospitals (A–Z)</h1>
          <p className="text-sm text-muted mt-0.5">
            {hospitals.length} hospitals across {areaCounts.length} Pune areas · Showing {filtered.length}
          </p>
        </div>
        <Button size="sm" variant="info" onClick={() => navigate('finder')}>
          View on Map
        </Button>
      </div>

      {/* Area Breakdown Chips */}
      <Card className="p-5 space-y-3">
        <div className="text-xs font-semibold text-strong flex items-center gap-1.5">
          <Building2 className="w-4 h-4 text-info" /> Pick a Pune Area
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setSelectedArea('All')}
            className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
              selectedArea === 'All'
                ? 'bg-nav text-on-dark border-nav-border'
                : 'bg-surfaceSoft text-body border-borderSoft'
            }`}
          >
            All Pune ({hospitals.length})
          </button>
          {areaCounts.slice(0, 18).map(([area, count]) => (
            <button
              key={area}
              type="button"
              onClick={() => setSelectedArea(area)}
              className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                selectedArea === area
                  ? 'bg-care text-on-dark border-care'
                  : 'bg-surfaceSoft text-body border-borderSoft hover:bg-pageAlt'
              }`}
            >
              {area} ({count})
            </button>
          ))}
        </div>
      </Card>

      {/* Filters & A-Z Strip */}
      <Card className="p-5 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by hospital name, street, or PIN code..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
            />
          </div>

          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value as 'All' | HospitalType)}
            className="px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
          >
            <option value="All">All Hospital Types</option>
            <option value="Government">Government</option>
            <option value="Private">Private</option>
            <option value="Trust/Charitable">Trust / Charitable</option>
          </select>

          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={erOnly}
              onChange={(e) => setErOnly(e.target.checked)}
              className="accent-emergency"
            />
            <span>Open 24 Hours (ER)</span>
          </label>
        </div>

        <div className="flex flex-wrap gap-1 pt-1">
          {alphabet.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setLetter(ch)}
              className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                letter === ch ? 'bg-info text-on-dark' : 'text-muted hover:bg-pageAlt hover:text-strong'
              }`}
            >
              {ch}
            </button>
          ))}
        </div>
      </Card>

      {/* Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.slice(0, 90).map((h) => (
          <Card key={h.id} className="p-5 flex flex-col justify-between gap-3.5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className={`font-semibold ${h.type === 'Government' ? 'text-nav' : h.type === 'Trust/Charitable' ? 'text-care' : 'text-info'}`}>
                  {h.type}
                </span>
                {h.emergencyStatus === 'Confirmed 24x7' && (
                  <>
                    <span className="text-muted">·</span>
                    <span className="font-semibold text-emergency">Open 24 Hours</span>
                  </>
                )}
              </div>
              <h2 className="font-bold text-base text-strong leading-snug">{h.name}</h2>
              <div className="text-xs text-muted flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-info shrink-0" />
                  <span>{h.area}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-info font-semibold tabular-nums">
                  ~{estimateQuickAutoMinutes(userLocation, h)} min by auto
                </span>
              </div>
              <p className="text-xs text-muted line-clamp-2">{h.address}</p>
              <div className="flex items-center gap-3 text-xs pt-1">
                {h.rating && (
                  <span className="inline-flex items-center gap-1 font-semibold text-strong">
                    <Star className="w-3.5 h-3.5 text-warning fill-current" /> {h.rating}
                  </span>
                )}
                <span className="text-muted">
                  {h.phone ? (
                    <span className="inline-flex items-center gap-1 text-strong">
                      <Phone className="w-3 h-3 text-care" /> {h.phone}
                    </span>
                  ) : (
                    'Phone not listed'
                  )}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-borderSoft">
              <Button size="sm" variant="care" className="flex-1" onClick={() => onOpenBooking(h.id)}>
                Book Visit
              </Button>
              <Button size="sm" variant="secondary" onClick={() => navigate('detail', { hospitalId: h.id })}>
                View Info
              </Button>
            </div>
          </Card>
        ))}
      </div>
      {filtered.length > 90 && (
        <p className="text-center text-xs text-muted">
          Showing first 90 hospitals — choose an area, letter, or search above to see more.
        </p>
      )}
    </div>
  );
}

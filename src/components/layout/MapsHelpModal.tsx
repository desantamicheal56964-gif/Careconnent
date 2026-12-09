import { Modal, TagBadge } from '../ui/Primitives';
import { CheckCircle2, MapPin, Globe, ShieldCheck } from 'lucide-react';

export function MapsHelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const hasGoogleKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="How Maps & Hospital Data Work"
      subtitle="Zero-blank-map architecture with Google Maps Platform + OpenStreetMap fallback"
    >
      <div className="space-y-4 text-sm text-body">
        <div className="flex items-center gap-2 p-3 rounded-xl bg-surfaceSoft border border-borderSoft">
          <MapPin className="w-5 h-5 text-info shrink-0" />
          <div>
            <div className="font-semibold text-strong">
              Current Mode:{' '}
              {hasGoogleKey
                ? 'Google Maps Platform Enabled (with OSM fallback if offline/quota reached)'
                : 'OpenStreetMap + Verified Pune Snapshot Mode'}
            </div>
            <div className="text-xs text-muted mt-0.5">
              Every hospital on the map comes from verified OpenStreetMap Pune/PCMC hospital records and optional live Google Places API (New) lookups — never invented names or coordinates.
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="font-bold text-strong text-sm">Google Maps Platform APIs Integrated</h3>
          <ul className="space-y-1.5 text-xs">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-care shrink-0 mt-0.5" />
              <span><strong>Maps JavaScript API & Advanced Markers:</strong> Custom color-coded hospital pins, MarkerClusterer, traffic layer, and dark style.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-care shrink-0 mt-0.5" />
              <span><strong>Places API (New) & Autocomplete:</strong> &ldquo;Search this area&rdquo; live verification and Pune locality autocomplete.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-care shrink-0 mt-0.5" />
              <span><strong>Routes API & Route Matrix:</strong> Live traffic ETAs for driving, walking, and transit into the hospital ranking engine.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-care shrink-0 mt-0.5" />
              <span><strong>Geocoding & Street View:</strong> Reverse-geocoding draggable user pins and hospital entrance Street View previews.</span>
            </li>
          </ul>
        </div>

        <div className="p-3.5 rounded-xl bg-pageAlt border border-borderSoft space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-strong flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-info" /> Developer Setup Reference
            </span>
            <TagBadge tone="info">VITE_GOOGLE_MAPS_API_KEY</TagBadge>
          </div>
          <p className="text-xs text-muted leading-relaxed">
            In production or local environments, configure <code className="font-mono text-strong">VITE_GOOGLE_MAPS_API_KEY</code> in environment secrets with Maps JS, Places (New), Routes, Geocoding, and Street View Static APIs enabled. All responses are cached for 24 hours in IndexedDB to protect quota.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted">
          <ShieldCheck className="w-4 h-4 text-care shrink-0" />
          <span>No API keys are ever stored in source code or entered in the browser UI.</span>
        </div>
      </div>
    </Modal>
  );
}

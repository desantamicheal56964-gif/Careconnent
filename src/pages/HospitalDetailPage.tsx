import { useMemo, useState } from 'react';
import {
  Accessibility,
  ArrowLeft,
  BedDouble,
  Building2,
  Camera,
  CheckCircle2,
  ExternalLink,
  Globe,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  Star,
  Stethoscope,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getDoctorsForHospital } from '../data/doctors';
import { Button, Card, MatchScoreRing, Modal, TagBadge } from '../components/ui/Primitives';
import { HospitalTourPanel } from '../components/tour/HospitalTourModal';
import { buildGoogleMapsDirectionsUrl, buildStreetViewStaticUrl } from '../components/map/mapTokens';
import { TravelPlanner } from '../components/travel/TravelPlanner';

type DetailTab = 'overview' | 'doctors' | 'facilities' | 'tour' | 'reviews' | 'costs';

export function HospitalDetailPage({
  onOpenBooking,
}: {
  onOpenBooking: (hospitalId: string, doctorId?: string) => void;
}) {
  const { selectedHospitalId, rankedHospitals, navigate } = useApp();
  const [tab, setTab] = useState<DetailTab>('overview');
  const [streetViewOpen, setStreetViewOpen] = useState(false);

  const ranked = useMemo(() => {
    return (
      rankedHospitals.find((r) => r.hospital.id === selectedHospitalId) ??
      rankedHospitals[0]
    );
  }, [rankedHospitals, selectedHospitalId]);

  const doctors = useMemo(
    () => (ranked ? getDoctorsForHospital(ranked.hospital) : []),
    [ranked]
  );

  if (!ranked) return null;
  const { hospital } = ranked;
  const streetViewUrl = buildStreetViewStaticUrl(hospital.lat, hospital.lng);

  const tabs: Array<{ id: DetailTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'doctors', label: `Doctors (${doctors.length})` },
    { id: 'facilities', label: 'Beds & Facilities' },
    { id: 'tour', label: '2D / 3D Seats & Beds' },
    { id: 'reviews', label: 'Reviews & Info' },
    { id: 'costs', label: 'Fees & Govt Schemes' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <button
        type="button"
        onClick={() => navigate('finder')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-info hover:underline cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Hospitals
      </button>

      {/* Hero Hospital Summary Card */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-2.5 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={`font-semibold ${hospital.type === 'Government' ? 'text-nav' : hospital.type === 'Trust/Charitable' ? 'text-care' : 'text-info'}`}>
                {hospital.type}
              </span>
              {hospital.emergencyStatus === 'Confirmed 24x7' && (
                <>
                  <span className="text-muted">·</span>
                  <span className="font-semibold text-emergency">Open 24 Hours (Emergency)</span>
                </>
              )}
              {hospital.accreditation.length > 0 && (
                <>
                  <span className="text-muted">·</span>
                  <span className="text-muted">{hospital.accreditation.join(', ')}</span>
                </>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-strong tracking-tight">{hospital.name}</h1>

            <div className="flex flex-wrap items-center gap-4 text-sm text-body">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-info shrink-0" /> {hospital.address}
              </span>
              {hospital.rating && (
                <span className="inline-flex items-center gap-1 font-semibold text-strong">
                  <Star className="w-4 h-4 text-warning fill-current" /> {hospital.rating} ({hospital.reviewCount} reviews)
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-muted pt-1">
              <span>Phone: <strong className="text-strong">{hospital.phone || 'Not listed'}</strong></span>
              <span>Travel: <strong className="text-strong">{hospital.distanceKm} km (~{hospital.etaMinutes} min)</strong></span>
              {hospital.website && (
                <a
                  href={hospital.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-info hover:underline font-medium"
                >
                  <Globe className="w-3.5 h-3.5" /> Website <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 shrink-0">
            <MatchScoreRing score={ranked.score} size={68} />
            <div className="flex flex-col gap-2">
              <Button variant="care" onClick={() => onOpenBooking(hospital.id)}>
                Book Visit & Seat
              </Button>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => setStreetViewOpen(true)}>
                  <Camera className="w-3.5 h-3.5 text-info" /> Entrance View
                </Button>
                <a
                  href={
                    hospital.googleMapsUri ||
                    buildGoogleMapsDirectionsUrl(hospital.lat, hospital.lng, hospital.name)
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-borderSoft text-xs font-semibold text-strong hover:bg-pageAlt"
                >
                  <Navigation className="w-3.5 h-3.5 text-care" /> Directions
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-3 border-t border-borderSoft">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
                tab === item.id
                  ? 'bg-nav text-on-dark'
                  : 'bg-surfaceSoft text-strong hover:bg-pageAlt border border-borderSoft'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </Card>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-7 p-6 space-y-4 text-sm">
            <h2 className="font-bold text-strong text-base">About This Hospital</h2>
            <p className="text-body text-sm leading-relaxed">
              {hospital.editorialSummary ||
                `${hospital.name} is a ${hospital.type.toLowerCase()} hospital in ${hospital.area}, Pune. Map location and address details are verified from Pune map records.`}
            </p>

            <div>
              <div className="text-xs font-bold text-strong mb-2 flex items-center gap-1.5">
                <Stethoscope className="w-4 h-4 text-care" /> Departments & Specialties
                {!hospital.specialtiesVerified && <span className="text-muted font-normal">(Estimated)</span>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {hospital.specialties.map((sp) => (
                  <TagBadge key={sp} tone="info">{sp}</TagBadge>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-borderSoft">
              <div className="text-xs font-bold text-strong mb-2">Why this hospital is #{ranked.rank} for you</div>
              <ul className="space-y-1.5 text-xs text-body">
                {ranked.reasons.map((r) => (
                  <li key={r} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-care shrink-0" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Card>

          <Card className="lg:col-span-5 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-strong text-base flex items-center gap-1.5">
                <BedDouble className="w-4 h-4 text-info" /> Estimated Beds & Wait Time
              </h2>
              <span className="text-[11px] text-muted">Sample estimate</span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs border-y border-borderSoft py-4">
              <div>
                <div className="text-muted">ICU Beds Free</div>
                <div className="text-xl font-bold text-care tabular-nums mt-0.5">
                  {hospital.beds.icuAvailable} / {hospital.beds.icuTotal}
                </div>
              </div>
              <div>
                <div className="text-muted">General Ward Free</div>
                <div className="text-xl font-bold text-info tabular-nums mt-0.5">
                  {hospital.beds.generalAvailable} / {hospital.beds.generalTotal}
                </div>
              </div>
              <div className="pt-2">
                <div className="text-muted">Average OPD Wait</div>
                <div className="text-xl font-bold text-strong tabular-nums mt-0.5">
                  ~{hospital.averageOpdWaitMinutes} min
                </div>
              </div>
              <div className="pt-2">
                <div className="text-muted">Waiting Area</div>
                <div className="text-xl font-bold text-strong mt-0.5">
                  {ranked.crowdLevel}
                </div>
              </div>
            </div>

            {hospital.phone && (
              <a
                href={`tel:${hospital.phone}`}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-care text-on-dark text-xs font-bold hover:bg-care-dark"
              >
                <Phone className="w-4 h-4" /> Call Reception ({hospital.phone})
              </a>
            )}
          </Card>

          <div className="lg:col-span-12">
            <TravelPlanner hospital={hospital} />
          </div>
        </div>
      )}

      {tab === 'doctors' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span>Pick a doctor below to choose your time slot and waiting seat.</span>
            <span>Sample Pune doctor roster</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {doctors.map((doc) => (
              <Card key={doc.id} className="p-5 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-xl bg-nav text-on-dark font-bold flex items-center justify-center shrink-0">
                      {doc.initials}
                    </div>
                    <div>
                      <div className="font-bold text-sm text-strong">{doc.name}</div>
                      <div className="text-xs font-semibold text-info">{doc.specialty}</div>
                      <div className="text-[11px] text-muted">{doc.qualifications}</div>
                    </div>
                  </div>
                  <p className="text-xs text-body leading-relaxed">{doc.about}</p>
                  <div className="text-[11px] text-muted">
                    {doc.yearsOfExperience} yrs exp · {doc.languages.join(', ')}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-borderSoft">
                  <span className="font-bold text-sm text-strong tabular-nums">₹{doc.consultationFee}</span>
                  <Button size="sm" variant="care" onClick={() => onOpenBooking(hospital.id, doc.id)}>
                    Book Slot
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          <TravelPlanner hospital={hospital} />
        </div>
      )}

      {tab === 'facilities' && (
        <Card className="p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-strong text-base flex items-center gap-2">
              <Building2 className="w-4 h-4 text-info" /> Facilities, Accessibility & Blood Bank
            </h2>
            <span className="text-xs text-muted">Estimated availability</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {hospital.facilities.map((fac) => (
              <TagBadge key={fac} tone="care">{fac}</TagBadge>
            ))}
            {hospital.accessibility.wheelchairEntrance && (
              <TagBadge tone="info">
                <Accessibility className="w-3 h-3" /> Wheelchair Accessible Entrance
              </TagBadge>
            )}
          </div>

          <div>
            <div className="text-xs font-bold text-strong mb-2">Estimated Blood Units Available</div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 text-center text-xs">
              {Object.entries(hospital.bloodStock).map(([grp, units]) => (
                <div key={grp} className="p-2.5 rounded-xl bg-surfaceSoft border border-borderSoft">
                  <div className="font-bold text-strong">{grp}</div>
                  <div className={`font-bold tabular-nums ${units > 0 ? 'text-care' : 'text-emergency'}`}>
                    {units} u
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {tab === 'tour' && <HospitalTourPanel hospital={hospital} />}

      {tab === 'reviews' && (
        <Card className="p-6 space-y-3 text-sm">
          <h2 className="font-bold text-strong text-base">Map Source & Verified Details</h2>
          <p className="text-xs text-body">
            Map source:{' '}
            <strong>
              {hospital.provenance.source === 'both'
                ? 'Google Maps & OpenStreetMap'
                : hospital.provenance.source === 'google'
                ? 'Google Maps'
                : hospital.provenance.source === 'user-reported'
                ? 'Community Listed'
                : 'OpenStreetMap'}
            </strong>{' '}
            · Confidence: <strong>{hospital.provenance.typeConfidence}</strong>
          </p>
          <div className="flex flex-wrap gap-1.5">
            {hospital.provenance.verifiedFields.map((f) => (
              <TagBadge key={f} tone="care">Verified: {f}</TagBadge>
            ))}
          </div>
          {hospital.reviewSummary && (
            <div className="p-3.5 rounded-xl bg-surfaceSoft text-xs text-body leading-relaxed">
              {hospital.reviewSummary}
            </div>
          )}
        </Card>
      )}

      {tab === 'costs' && (
        <Card className="p-6 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-strong text-base flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-care" /> Typical Fees & Accepted Health Schemes
            </h2>
            <span className="text-muted">Confirm exact bill at desk</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-y border-borderSoft py-4">
            <div className="space-y-1">
              <div className="text-muted">Doctor Visit Fee Range</div>
              <div className="text-lg font-bold text-strong tabular-nums">
                ₹{hospital.consultationFeeRange[0]} – ₹{hospital.consultationFeeRange[1]}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-muted">Accepted Schemes / Cashless</div>
              <div className="font-bold text-care text-sm">{hospital.acceptedSchemes.join(', ')}</div>
            </div>
          </div>
          <Button size="sm" variant="info" onClick={() => navigate('welfare')}>
            Check PM-JAY / MJPJAY Eligibility & Costs
          </Button>
        </Card>
      )}

      {/* Street View Preview Modal */}
      {streetViewOpen && (
        <Modal
          open={streetViewOpen}
          onClose={() => setStreetViewOpen(false)}
          title={`Entrance Street View — ${hospital.name}`}
          subtitle={`${hospital.lat.toFixed(5)}, ${hospital.lng.toFixed(5)}`}
        >
          <div className="space-y-3 text-xs">
            {streetViewUrl ? (
              <img
                src={streetViewUrl}
                alt={`Street view near ${hospital.name}`}
                className="w-full h-72 object-cover rounded-xl border border-borderSoft"
              />
            ) : (
              <div className="p-6 rounded-xl bg-surfaceSoft border border-borderSoft text-center space-y-2">
                <Camera className="w-8 h-8 text-info mx-auto" />
                <div className="font-bold text-strong">Street View Static preview requires VITE_GOOGLE_MAPS_API_KEY</div>
                <p className="text-muted">
                  You can still open the hospital entrance directly in Google Maps Street View below.
                </p>
              </div>
            )}
            <div className="flex justify-end">
              <a
                href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${hospital.lat},${hospital.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-info text-on-dark font-semibold"
              >
                Open Interactive Street View in Google Maps <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

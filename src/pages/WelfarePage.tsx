import { useMemo, useState } from 'react';
import { Calculator, CheckCircle2, IndianRupee, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Button, Card, TagBadge } from '../components/ui/Primitives';

const PROCEDURES = [
  { name: 'Normal Maternity Delivery', govt: '₹0 – ₹1,500', trust: '₹12,000 – ₹25,000', pvt: '₹45,000 – ₹90,000', scheme: 'Free under PM-JAY / MJPJAY / JSSK' },
  { name: 'C-Section Delivery', govt: '₹0 – ₹2,500', trust: '₹22,000 – ₹40,000', pvt: '₹75,000 – ₹1,50,000', scheme: 'Covered up to ₹5L under MJPJAY / PM-JAY' },
  { name: 'Cataract Surgery (1 Eye)', govt: '₹0 – ₹500', trust: '₹6,000 – ₹15,000', pvt: '₹25,000 – ₹55,000', scheme: 'Free at empaneled Trust & Govt centres' },
  { name: 'Coronary Angioplasty (1 Stent)', govt: '₹0 – ₹15,000', trust: '₹65,000 – ₹1,10,000', pvt: '₹1,40,000 – ₹2,60,000', scheme: 'Cashless under MJPJAY / PM-JAY / CGHS' },
  { name: 'Hemodialysis (Per Session)', govt: '₹0 – ₹250', trust: '₹900 – ₹1,400', pvt: '₹2,000 – ₹3,500', scheme: 'Pradhan Mantri National Dialysis Programme' },
  { name: 'MRI / CT Brain Scan', govt: '₹500 – ₹1,800', trust: '₹2,500 – ₹4,500', pvt: '₹5,500 – ₹9,500', scheme: 'Subsidized at PMC/Sassoon & Trust centres' },
];

export function WelfarePage() {
  const { hospitals, setFilters, navigate } = useApp();

  const [rationCard, setRationCard] = useState<'Yellow/Orange' | 'White/None'>('Yellow/Orange');
  const [govtEmployee, setGovtEmployee] = useState(false);
  const [esicWorker, setEsicWorker] = useState(false);
  const [senior70, setSenior70] = useState(false);

  const eligibleSchemes = useMemo(() => {
    const list: Array<{ name: string; benefit: string }> = [];
    if (rationCard === 'Yellow/Orange' || senior70) {
      list.push({
        name: 'Ayushman Bharat PM-JAY & MJPJAY (Maharashtra)',
        benefit: 'Up to ₹5,00,000 per family per year cashless secondary & tertiary hospitalization (universalised in Maharashtra for Yellow/Orange/Antyodaya cards & 70+ seniors).',
      });
    }
    if (govtEmployee) {
      list.push({
        name: 'CGHS / State Govt Medical Reimbursement',
        benefit: 'Cashless / capped-rate care at CGHS-empaneled Pune hospitals.',
      });
    }
    if (esicWorker) {
      list.push({
        name: 'ESIS (Employee State Insurance)',
        benefit: 'Full medical & maternity coverage at ESIS hospitals (Aundh, Chinchwad, Bibvewadi) & tie-up centres.',
      });
    }
    if (list.length === 0) {
      list.push({
        name: 'Trust / Charitable Subsidized Care & Jan Aushadhi',
        benefit: 'Even without a ration card, Pune Trust hospitals (KEM, Deenanath, Poona, Sancheti, Jehangir) offer Indigent/Weaker-Section beds under Maharashtra Charity Commissioner norms (10% free + 10% subsidized).',
      });
    }
    return list;
  }, [rationCard, govtEmployee, esicWorker, senior70]);

  const affordableHospitals = useMemo(
    () => hospitals.filter((h) => h.type === 'Government' || h.type === 'Trust/Charitable').slice(0, 8),
    [hospitals]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-strong tracking-tight flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-care" /> Free Care Schemes & Cost Guide
        </h1>
        <p className="text-sm text-muted mt-0.5">
          Check if you qualify for PM-JAY, MJPJAY, CGHS, or ESIS and compare common hospital costs in Pune.
        </p>
      </div>

      {/* Scheme Eligibility Checker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5 p-6 space-y-4 text-xs">
          <h2 className="font-bold text-base text-strong">Check Your Eligibility</h2>
          <div className="space-y-3">
            <div>
              <label className="block font-semibold text-strong mb-1">Maharashtra Ration Card</label>
              <select
                value={rationCard}
                onChange={(e) => setRationCard(e.target.value as 'Yellow/Orange' | 'White/None')}
                className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
              >
                <option value="Yellow/Orange">Yellow / Orange / Antyodaya Ration Card</option>
                <option value="White/None">White Card / No Ration Card</option>
              </select>
            </div>

            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={senior70} onChange={(e) => setSenior70(e.target.checked)} className="accent-care" />
              <span>Senior Citizen (Age 70+) — Ayushman Vaya Vandana</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={govtEmployee} onChange={(e) => setGovtEmployee(e.target.checked)} className="accent-info" />
              <span>Govt Employee or Pensioner (CGHS)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={esicWorker} onChange={(e) => setEsicWorker(e.target.checked)} className="accent-info" />
              <span>Covered Under ESIS</span>
            </label>
          </div>
        </Card>

        <Card className="lg:col-span-7 p-6 space-y-3">
          <h2 className="font-bold text-base text-strong">Schemes You Can Use</h2>
          <div className="space-y-3">
            {eligibleSchemes.map((s) => (
              <div key={s.name} className="p-4 rounded-xl bg-care-light/45 border border-care-border space-y-1 text-xs">
                <div className="font-bold text-care text-sm flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" /> {s.name}
                </div>
                <p className="text-body leading-relaxed">{s.benefit}</p>
              </div>
            ))}
          </div>
          <Button
            size="sm"
            variant="care"
            onClick={() => {
              setFilters((p) => ({ ...p, scheme: 'MJPJAY', hospitalTypes: ['Government', 'Trust/Charitable'] }));
              navigate('finder');
            }}
          >
            Find Govt & Trust Hospitals in Pune
          </Button>
        </Card>
      </div>

      {/* Cost Comparison Table */}
      <Card className="p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-base text-strong flex items-center gap-2">
            <Calculator className="w-5 h-5 text-info" /> Typical Treatment Costs in Pune
          </h2>
          <span className="text-xs text-muted">Approximate guide — confirm exact bill at hospital desk</span>
        </div>
        <div className="overflow-x-auto rounded-xl border border-borderSoft">
          <table className="w-full text-left text-xs">
            <thead className="bg-pageAlt text-strong">
              <tr>
                <th className="p-3 font-bold">Treatment</th>
                <th className="p-3 font-bold">Government</th>
                <th className="p-3 font-bold">Trust / Charitable</th>
                <th className="p-3 font-bold">Private</th>
                <th className="p-3 font-bold">Scheme Help</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderSoft">
              {PROCEDURES.map((proc) => (
                <tr key={proc.name} className="bg-surface">
                  <td className="p-3 font-semibold text-strong">{proc.name}</td>
                  <td className="p-3 font-bold text-care tabular-nums">{proc.govt}</td>
                  <td className="p-3 text-info font-semibold tabular-nums">{proc.trust}</td>
                  <td className="p-3 text-body tabular-nums">{proc.pvt}</td>
                  <td className="p-3 text-muted">{proc.scheme}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Affordable Govt & Trust Spotlight */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-strong flex items-center gap-1.5">
          <IndianRupee className="w-4 h-4 text-care" /> Government & Trust Hospitals in Pune
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {affordableHospitals.map((h) => (
            <Card key={h.id} className="p-4 space-y-2 text-xs">
              <div className={`font-semibold ${h.type === 'Government' ? 'text-nav' : 'text-care'}`}>{h.type}</div>
              <div className="font-bold text-strong text-sm line-clamp-1">{h.name}</div>
              <div className="text-muted">{h.area}</div>
              <Button size="sm" variant="secondary" className="w-full" onClick={() => navigate('detail', { hospitalId: h.id })}>
                View Schemes & Fees
              </Button>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

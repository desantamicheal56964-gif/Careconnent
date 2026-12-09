import { useState } from 'react';
import { FileHeart, HeartPulse, Sparkles, Trash2, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { summarizeHealthRecord } from '../lib/gemini';
import type { HealthRecordItem } from '../types';
import { Button, Card, TagBadge } from '../components/ui/Primitives';

export function RecordsPage() {
  const {
    healthRecords,
    addHealthRecord,
    updateHealthRecord,
    deleteAllRecords,
    medicalId,
    setMedicalId,
    language,
    pushToast,
  } = useApp();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<HealthRecordItem['category']>('Lab report');
  const [textNote, setTextNote] = useState('');
  const [summarizingId, setSummarizingId] = useState<string | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const item: HealthRecordItem = {
        id: `rec_${Date.now()}`,
        title: title.trim() || file.name,
        category,
        date: new Date().toISOString().slice(0, 10),
        fileName: file.name,
        mimeType: file.type || 'text/plain',
        dataUrl: typeof reader.result === 'string' ? reader.result : undefined,
        extractedText: textNote.trim() || undefined,
      };
      addHealthRecord(item);
      setTitle('');
      setTextNote('');
      pushToast({ title: 'Record Added Locally', description: `${item.title} stored privately in your browser.`, tone: 'care' });
    };
    reader.readAsDataURL(file);
  };

  const handleAddTextReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !textNote.trim()) return;
    addHealthRecord({
      id: `rec_${Date.now()}`,
      title: title.trim(),
      category,
      date: new Date().toISOString().slice(0, 10),
      fileName: 'text-report.txt',
      mimeType: 'text/plain',
      extractedText: textNote.trim(),
    });
    setTitle('');
    setTextNote('');
    pushToast({ title: 'Record Saved Locally', tone: 'care' });
  };

  const handleSummarize = async (rec: HealthRecordItem) => {
    setSummarizingId(rec.id);
    let imageBase64: string | undefined;
    if (rec.dataUrl && rec.mimeType.startsWith('image/')) {
      imageBase64 = rec.dataUrl.split(',')[1];
    }
    const result = await summarizeHealthRecord({
      title: rec.title,
      text: rec.extractedText,
      imageBase64,
      mimeType: rec.mimeType,
      language,
    });
    updateHealthRecord(rec.id, { aiSummary: result });
    setSummarizingId(null);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-strong tracking-tight flex items-center gap-2">
            <FileHeart className="w-6 h-6 text-info" /> My Health Records & Medical ID
          </h1>
          <p className="text-sm text-muted mt-0.5">
            Saved privately on your device — keep your lab reports, prescriptions, and emergency info in one place.
          </p>
        </div>
        {healthRecords.length > 0 && (
          <Button size="sm" variant="ghost" onClick={deleteAllRecords}>
            <Trash2 className="w-3.5 h-3.5 text-emergency" /> Delete All
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Medical ID Editor */}
        <Card className="lg:col-span-4 p-5 space-y-3 text-xs">
          <div className="font-bold text-base text-strong flex items-center gap-2">
            <HeartPulse className="w-5 h-5 text-emergency" /> Emergency Medical ID
          </div>
          <div>
            <label className="block font-semibold text-strong mb-1">Full Name</label>
            <input
              type="text"
              value={medicalId.fullName}
              onChange={(e) => setMedicalId((p) => ({ ...p, fullName: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
            />
          </div>
          <div>
            <label className="block font-semibold text-strong mb-1">Blood Group</label>
            <select
              value={medicalId.bloodGroup}
              onChange={(e) => setMedicalId((p) => ({ ...p, bloodGroup: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
            >
              {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-strong mb-1">Known Allergies</label>
            <input
              type="text"
              value={medicalId.allergies}
              onChange={(e) => setMedicalId((p) => ({ ...p, allergies: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
            />
          </div>
          <div>
            <label className="block font-semibold text-strong mb-1">Chronic Conditions</label>
            <input
              type="text"
              value={medicalId.conditions}
              onChange={(e) => setMedicalId((p) => ({ ...p, conditions: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
            />
          </div>
          <div>
            <label className="block font-semibold text-strong mb-1">Regular Medications</label>
            <input
              type="text"
              value={medicalId.medications}
              onChange={(e) => setMedicalId((p) => ({ ...p, medications: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
            />
          </div>
        </Card>

        {/* Upload + List */}
        <div className="lg:col-span-8 space-y-5">
          <Card className="p-5 space-y-3 text-xs">
            <h2 className="font-bold text-base text-strong">Add Prescription or Lab Report</h2>
            <form onSubmit={handleAddTextReport} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Report title (e.g. CBC Blood Test)"
                  className="px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as HealthRecordItem['category'])}
                  className="px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
                >
                  <option value="Lab report">Lab report</option>
                  <option value="Prescription">Prescription</option>
                  <option value="Scan">Scan (X-Ray / MRI)</option>
                  <option value="Discharge summary">Discharge summary</option>
                </select>
              </div>

              <textarea
                rows={2}
                value={textNote}
                onChange={(e) => setTextNote(e.target.value)}
                placeholder="Optional: paste report values (e.g. Hemoglobin 10.4 g/dL, Fasting Glucose 142 mg/dL) for AI summary..."
                className="w-full p-3 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong font-semibold cursor-pointer hover:bg-pageAlt">
                  <Upload className="w-4 h-4 text-info" />
                  <span>Upload Image / PDF</span>
                  <input type="file" accept="image/*,.pdf,.txt" onChange={handleFileUpload} className="hidden" />
                </label>

                <Button type="submit" variant="care" disabled={!title.trim() || !textNote.trim()}>
                  Save Text Note
                </Button>
              </div>
            </form>
          </Card>

          <div className="space-y-3">
            {healthRecords.map((rec) => (
              <Card key={rec.id} className="p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <TagBadge tone="info">{rec.category}</TagBadge>
                    <h3 className="font-bold text-sm text-strong mt-1">{rec.title}</h3>
                    <div className="text-muted">{rec.date} · {rec.fileName}</div>
                  </div>
                  <Button
                    size="sm"
                    variant="care"
                    disabled={summarizingId === rec.id}
                    onClick={() => handleSummarize(rec)}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{summarizingId === rec.id ? 'Summarizing...' : 'Summarize with AI'}</span>
                  </Button>
                </div>

                {rec.extractedText && (
                  <div className="p-2.5 rounded-xl bg-surfaceSoft border border-borderSoft font-mono text-[11px] text-body">
                    {rec.extractedText}
                  </div>
                )}

                {rec.aiSummary && (
                  <div className="p-3.5 rounded-xl bg-info-light/50 border border-borderSoft space-y-2">
                    <div className="font-bold text-strong">Plain-Language AI Summary</div>
                    <p className="text-body leading-relaxed">{rec.aiSummary.summary}</p>
                    {rec.aiSummary.flaggedValues.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {rec.aiSummary.flaggedValues.map((fv) => (
                          <TagBadge
                            key={fv.label}
                            tone={fv.flag === 'normal' ? 'care' : 'warning'}
                          >
                            {fv.label}: {fv.value} ({fv.flag})
                          </TagBadge>
                        ))}
                      </div>
                    )}
                    <p className="text-[10px] text-muted">{rec.aiSummary.disclaimer}</p>
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCopy,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Phone,
  Send,
  User,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { PUNE_AREA_PRESETS } from '../../lib/geo';
import type { UserRole } from '../../types';
import { Button, Modal, TagBadge } from '../ui/Primitives';

const WHATSAPP_NUMBER = '917822834488';
const WHATSAPP_DISPLAY = '+91 78228 34488';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ROLE_LABELS: Record<UserRole, string> = {
  patient: 'Patient / Family',
  provider: 'Provider / Hospital Desk',
  volunteer: 'Community Volunteer',
  admin: 'Command Officer',
};

export function WhatsAppInquiryModal() {
  const { inquiryModalOpen, closeInquiryModal } = useAuth();
  const { pushToast } = useApp();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [area, setArea] = useState('Kondhwa');
  const [role, setRole] = useState<UserRole>('patient');
  const [notes, setNotes] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedDraft, setCopiedDraft] = useState(false);

  const draftedMessage = useMemo(() => {
    const lines = [
      'Hello CareConnect Pune,',
      'I would like to send a healthcare inquiry:',
      '',
      `• Full Name: ${fullName.trim() || '(Not provided)'}`,
      `• Phone Number: ${phone.trim() || '(Not provided)'}`,
      `• Email Address: ${email.trim() || '(Not provided)'}`,
      `• Pune Area: ${area}, Pune`,
      `• Category: ${ROLE_LABELS[role]}`,
    ];

    if (notes.trim()) {
      lines.push(`• Inquiry Details: ${notes.trim()}`);
    }

    return lines.join('\n');
  }, [fullName, phone, email, area, role, notes]);

  const whatsappUrl = useMemo(
    () => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(draftedMessage)}`,
    [draftedMessage]
  );

  const validateInquiry = (): boolean => {
    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return false;
    }
    if (email.trim() && !EMAIL_REGEX.test(email.trim())) {
      setErrorMsg('Please enter a valid email address or leave it blank.');
      return false;
    }
    setErrorMsg(null);
    return true;
  };

  const handleWhatsAppClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!validateInquiry()) {
      e.preventDefault();
      return;
    }
    pushToast({
      title: 'WhatsApp Inquiry Drafted',
      description: `Opening WhatsApp chat with ${WHATSAPP_DISPLAY}.`,
      tone: 'care',
    });
  };

  const handleCopyDraft = async () => {
    if (!validateInquiry()) return;
    try {
      await navigator.clipboard.writeText(draftedMessage);
      setCopiedDraft(true);
      setTimeout(() => setCopiedDraft(false), 2500);
      pushToast({
        title: 'Message Copied',
        description: 'Drafted WhatsApp inquiry copied to clipboard.',
        tone: 'info',
      });
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <Modal
      open={inquiryModalOpen}
      onClose={closeInquiryModal}
      title="WhatsApp Patient Inquiry"
      subtitle={`Fill in your details to send a drafted inquiry directly to ${WHATSAPP_DISPLAY}`}
    >
      <div className="space-y-4 text-xs">
        <div className="p-3 rounded-xl bg-care-light border border-care-border flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-strong font-semibold">
            <MessageCircle className="w-4 h-4 text-care shrink-0" />
            <span>Direct WhatsApp Desk · No Sign-Up Required</span>
          </div>
          <TagBadge tone="care">{WHATSAPP_DISPLAY}</TagBadge>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-emergency-light border border-emergency/30 text-emergency font-semibold">
            {errorMsg}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            validateInquiry();
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-strong mb-1">Full Name *</label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Aarav Kulkarni"
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-strong mb-1">Phone Number</label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98220 44110"
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-strong mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="you@example.com"
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-strong mb-1">Pune Area</label>
              <div className="relative">
                <MapPin className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                >
                  {PUNE_AREA_PRESETS.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-strong mb-1">Category / Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
              >
                <option value="patient">Patient / Family</option>
                <option value="provider">Provider / Hospital Desk</option>
                <option value="volunteer">Community Volunteer</option>
                <option value="admin">Command Officer</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-strong mb-1">Inquiry Note (Optional)</label>
            <div className="relative">
              <MessageSquareText className="w-3.5 h-3.5 text-muted absolute left-3 top-2.5" />
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Mention hospital preference, doctor specialty, or assistance needed..."
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong resize-none"
              />
            </div>
          </div>

          {/* Live Drafted WhatsApp Message Preview */}
          <div className="p-3 rounded-xl bg-pageAlt border border-borderSoft space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-strong flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-care" />
                Drafted WhatsApp Message
              </span>
              <button
                type="button"
                onClick={() => void handleCopyDraft()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-info hover:underline cursor-pointer"
              >
                <ClipboardCopy className="w-3 h-3" />
                <span>{copiedDraft ? 'Copied!' : 'Copy Draft'}</span>
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-body bg-surface p-2.5 rounded-lg border border-borderSoft">
              {draftedMessage}
            </pre>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={closeInquiryModal}>
              Close
            </Button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleWhatsAppClick}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-care hover:bg-care-dark text-on-dark text-sm font-semibold shadow-sm transition-all cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Inquire on WhatsApp</span>
            </a>
          </div>
        </form>
      </div>
    </Modal>
  );
}

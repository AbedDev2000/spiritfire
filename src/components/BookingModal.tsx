import React, { useState } from 'react';
import { Mail, MapPin, MessageCircle, Phone, Send, X } from 'lucide-react';
import { CONTACT_INFO } from '../lib/contact';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitBooking: (payload: { name: string; email: string; subject: string; message: string }) => Promise<void>;
}

export const BookingModal: React.FC<BookingModalProps> = ({ isOpen, onClose, onSubmitBooking }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [eventDetails, setEventDetails] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSubmitBooking({
        name,
        email,
        subject: 'Demande d’invitation / Booking Spirit Fire',
        message: eventDetails,
      });
      setName('');
      setEmail('');
      setEventDetails('');
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="max-w-lg w-full bg-white dark:bg-[#191614] border border-[#e6ddd2] dark:border-[#2c2521] rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#c62828] dark:text-[#f2be22]">
              Invitation Officielle
            </p>
            <h2 className="font-headline text-2xl font-bold text-[#1f1916] dark:text-[#f7f2ec] mt-1">
              Inviter Spirit Fire
            </h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#f2ebe1] dark:hover:bg-[#241f1c]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            placeholder="Nom / Église / Organisation"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full px-4 py-3 rounded-lg bg-[#faf7f2] dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm"
          />
          <input
            type="email"
            placeholder="E-mail de contact"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full px-4 py-3 rounded-lg bg-[#faf7f2] dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm"
          />
          <textarea
            rows={4}
            placeholder="Date souhaitée, ville, lieu et type d’événement..."
            value={eventDetails}
            onChange={(e) => setEventDetails(e.target.value)}
            required
            className="w-full px-4 py-3 rounded-lg bg-[#faf7f2] dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white font-bold text-sm disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>{loading ? 'Envoi...' : 'Transmettre la demande'}</span>
          </button>
        </form>

        <div className="pt-4 border-t border-[#e8dfd4] dark:border-[#2a231f] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5c4f47] dark:text-[#a8988d]">
          <a href={CONTACT_INFO.emailHref} className="inline-flex items-center gap-1.5 hover:text-[#c62828] dark:hover:text-[#f2be22]">
            <Mail className="w-3.5 h-3.5" />
            <span>{CONTACT_INFO.email}</span>
          </a>
          <a href={CONTACT_INFO.phoneHref} className="inline-flex items-center gap-1.5 hover:text-[#c62828] dark:hover:text-[#f2be22]">
            <Phone className="w-3.5 h-3.5" />
            <span>{CONTACT_INFO.phone}</span>
          </a>
          <a
            href={CONTACT_INFO.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 hover:text-[#c62828] dark:hover:text-[#f2be22]"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </a>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5" />
            <span>{CONTACT_INFO.location}</span>
          </span>
        </div>
      </div>
    </div>
  );
};

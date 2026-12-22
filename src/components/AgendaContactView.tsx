import React, { useState } from 'react';
import { Calendar, Check, Globe, Mail, MapPin, MessageCircle, Phone, Send, Users } from 'lucide-react';
import type { EventItem } from '../types';
import { resolveImageUrl } from '../lib/mediaAssets';
import { CONTACT_INFO } from '../lib/contact';

interface AgendaContactViewProps {
  events: EventItem[];
  onToggleRegister: (eventId: string) => Promise<void>;
  onSendMessage: (payload: { name: string; email: string; subject: string; message: string }) => Promise<void>;
}

export const AgendaContactView: React.FC<AgendaContactViewProps> = ({
  events,
  onToggleRegister,
  onSendMessage,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('Invitation concert / culte');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await onSendMessage({ name, email, subject, message });
      setName('');
      setEmail('');
      setMessage('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-16">
      <header className="max-w-2xl space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c62828] dark:text-[#f2be22]">
          Agenda & Contact
        </p>
        <h1 className="font-headline text-3xl sm:text-4xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
          Concerts, Veillées & Invitations
        </h1>
        <p className="text-base text-[#5c4f47] dark:text-[#b8aaa0]">
          Réservez votre place pour nos prochains rassemblements ou contactez la direction pour une invitation.
        </p>
      </header>

      {/* Events List */}
      <section className="space-y-6">
        {events.length === 0 ? (
          <div className="rounded-2xl bg-[#f3ede4] dark:bg-[#171412] p-12 text-center space-y-2">
            <Calendar className="w-8 h-8 mx-auto text-[#c62828] dark:text-[#f2be22]" />
            <p className="text-sm text-[#5c4f47] dark:text-[#a8988d]">
              Aucun événement programmé pour le moment.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {events.map((ev) => {
              const seatsLeft = Math.max(0, ev.maxSeats - ev.registeredCount);
              return (
                <article
                  key={ev.id}
                  className="rounded-2xl overflow-hidden bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] flex flex-col"
                >
                  <div className="aspect-[16/8] bg-[#1a1614]">
                    <img
                      src={resolveImageUrl(ev.image, 'concert')}
                      alt={ev.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#c62828] dark:text-[#f2be22]">
                        {ev.day} {ev.month} · {ev.tag} · {ev.time}
                      </p>
                      <h2 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                        {ev.title}
                      </h2>
                      <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
                        {ev.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-[#6e5f56] dark:text-[#9c8d82] pt-2 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" /> {ev.location}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" /> {ev.registeredCount}/{ev.maxSeats} inscrits ({seatsLeft} places restantes)
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => onToggleRegister(ev.id)}
                      className={`w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-colors ${
                        ev.isRegistered
                          ? 'bg-[#1b7f46] hover:bg-[#156939] text-white'
                          : 'bg-[#c62828] hover:bg-[#ad1f1f] text-white'
                      }`}
                    >
                      {ev.isRegistered ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Place réservée</span>
                        </>
                      ) : (
                        <span>Réserver une place</span>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Contact Form */}
      <section className="rounded-2xl bg-[#f3ede4] dark:bg-[#171412] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-2 space-y-5">
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c62828] dark:text-[#f2be22]">
              Écrire à la direction
            </p>
            <h2 className="font-headline text-2xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
              Inviter Spirit Fire ou poser une question
            </h2>
            <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
              Votre message est enregistré directement dans l’espace de la direction du ministère afin de vous répondre dans les plus brefs délais.
            </p>
          </div>

          <ul className="space-y-3 pt-2 border-t border-[#e2d8cb] dark:border-[#2a231f] text-sm">
            <li>
              <a
                href={CONTACT_INFO.emailHref}
                className="inline-flex items-center gap-3 text-[#2f2621] dark:text-[#e9dfd6] hover:text-[#c62828] dark:hover:text-[#f2be22] transition-colors"
              >
                <span className="w-8 h-8 rounded-lg bg-[#c62828]/10 dark:bg-[#f2be22]/10 text-[#c62828] dark:text-[#f2be22] flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" />
                </span>
                <span className="break-all">{CONTACT_INFO.email}</span>
              </a>
            </li>
            <li>
              <a
                href={CONTACT_INFO.phoneHref}
                className="inline-flex items-center gap-3 text-[#2f2621] dark:text-[#e9dfd6] hover:text-[#c62828] dark:hover:text-[#f2be22] transition-colors"
              >
                <span className="w-8 h-8 rounded-lg bg-[#c62828]/10 dark:bg-[#f2be22]/10 text-[#c62828] dark:text-[#f2be22] flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4" />
                </span>
                <span>Tél : {CONTACT_INFO.phone}</span>
              </a>
            </li>
            <li>
              <a
                href={CONTACT_INFO.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-3 text-[#2f2621] dark:text-[#e9dfd6] hover:text-[#c62828] dark:hover:text-[#f2be22] transition-colors"
              >
                <span className="w-8 h-8 rounded-lg bg-[#c62828]/10 dark:bg-[#f2be22]/10 text-[#c62828] dark:text-[#f2be22] flex items-center justify-center shrink-0">
                  <MessageCircle className="w-4 h-4" />
                </span>
                <span>WhatsApp : {CONTACT_INFO.whatsapp}</span>
              </a>
            </li>
            <li>
              <a
                href={CONTACT_INFO.facebookHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-3 text-[#2f2621] dark:text-[#e9dfd6] hover:text-[#c62828] dark:hover:text-[#f2be22] transition-colors"
              >
                <span className="w-8 h-8 rounded-lg bg-[#c62828]/10 dark:bg-[#f2be22]/10 text-[#c62828] dark:text-[#f2be22] flex items-center justify-center shrink-0">
                  <Globe className="w-4 h-4" />
                </span>
                <span>Facebook : {CONTACT_INFO.facebook}</span>
              </a>
            </li>
            <li className="inline-flex items-center gap-3 text-[#2f2621] dark:text-[#e9dfd6]">
              <span className="w-8 h-8 rounded-lg bg-[#c62828]/10 dark:bg-[#f2be22]/10 text-[#c62828] dark:text-[#f2be22] flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </span>
              <span>{CONTACT_INFO.location}</span>
            </li>
          </ul>
        </div>
        <form onSubmit={handleSubmit} className="lg:col-span-3 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="Nom complet"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="px-4 py-3 rounded-lg bg-white dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm text-[#1f1916] dark:text-[#f3ede6] focus:outline-none focus:border-[#c62828]"
            />
            <input
              type="email"
              placeholder="Adresse e-mail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="px-4 py-3 rounded-lg bg-white dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm text-[#1f1916] dark:text-[#f3ede6] focus:outline-none focus:border-[#c62828]"
            />
          </div>
          <input
            type="text"
            placeholder="Objet"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            required
            className="w-full px-4 py-3 rounded-lg bg-white dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm text-[#1f1916] dark:text-[#f3ede6] focus:outline-none focus:border-[#c62828]"
          />
          <textarea
            rows={4}
            placeholder="Votre message..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
            className="w-full px-4 py-3 rounded-lg bg-white dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm text-[#1f1916] dark:text-[#f3ede6] focus:outline-none focus:border-[#c62828]"
          />
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white font-bold text-sm disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? 'Envoi...' : 'Envoyer le message'}</span>
          </button>
        </form>
      </section>
    </div>
  );
};

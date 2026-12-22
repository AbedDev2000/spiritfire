import React, { useState } from 'react';
import { CheckCircle2, Flame, Heart, Music, Shield } from 'lucide-react';
import { LEVITE_ROLES } from '../types';

interface LevitesVisionViewProps {
  onRegisterMember: (payload: {
    name: string;
    email: string;
    role: string;
    pupitre?: string;
    department?: string;
    phone?: string;
    bio?: string;
  }) => Promise<void>;
}

const PILLARS = [
  {
    icon: Flame,
    title: 'Consécration',
    text: 'Une vie de prière et d’intimité avec Dieu avant toute prestation publique.',
  },
  {
    icon: Music,
    title: 'Excellence Musicale',
    text: 'Travail assidu des pupitres, de la justesse et de la cohésion d’ensemble.',
  },
  {
    icon: Heart,
    title: 'Humilité & Unité',
    text: 'Servir dans l’amour fraternel, sans rivalité, pour édifier le corps du Christ.',
  },
  {
    icon: Shield,
    title: 'Fidélité',
    text: 'Ponctualité, respect des répétitions et engagement durable auprès de la vision.',
  },
];

export const LevitesVisionView: React.FC<LevitesVisionViewProps> = ({ onRegisterMember }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<string>(LEVITE_ROLES[0]);
  const [pupitre, setPupitre] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onRegisterMember({
        name,
        email,
        role,
        pupitre,
        department: role === 'Ingé son' || role === 'Chargé de matériel' ? 'Technique' : role === 'Photographe' || role === 'Vidéaste' || role === 'Designer' || role === 'Community manager' ? 'Communication' : 'Louange',
        phone,
        bio,
      });
      setSubmitted(true);
      setName('');
      setEmail('');
      setPupitre('');
      setPhone('');
      setBio('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-16">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c62828] dark:text-[#f2be22]">
          Vision des Lévites
        </p>
        <h1 className="font-headline text-3xl sm:text-4xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
          Appelés à servir dans la sanctification et la joie
        </h1>
        <p className="text-base text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
          Rejoindre Spirit Fire, c’est intégrer une famille spirituelle dédiée à l’adoration, à la formation continue et au service bienveillant.
        </p>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {PILLARS.map((p) => {
          const Icon = p.icon;
          return (
            <div key={p.title} className="p-6 rounded-2xl bg-[#f3ede4] dark:bg-[#171412] space-y-3">
              <Icon className="w-6 h-6 text-[#c62828] dark:text-[#f2be22]" />
              <h2 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                {p.title}
              </h2>
              <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
                {p.text}
              </p>
            </div>
          );
        })}
      </div>

      {/* Registration Form */}
      <section className="max-w-2xl rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 sm:p-8 space-y-6">
        <div>
          <h2 className="font-headline text-2xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
            Déposer une demande d’adhésion
          </h2>
          <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] mt-1">
            Votre candidature sera examinée et validée par la direction depuis le tableau d’administration.
          </p>
        </div>

        {submitted ? (
          <div className="p-6 rounded-xl bg-[#e8f5ee] dark:bg-[#15291e] text-[#14532d] dark:text-[#86efac] flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-sm">Candidature enregistrée avec succès.</p>
              <p className="text-xs opacity-90">
                La direction vous contactera prochainement après validation de votre dossier.
              </p>
              <button
                onClick={() => setSubmitted(false)}
                className="text-xs font-bold underline pt-1"
              >
                Soumettre une autre demande
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                placeholder="Nom complet *"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="px-4 py-3 rounded-lg bg-[#faf7f2] dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm text-[#1f1916] dark:text-[#f3ede6] focus:outline-none focus:border-[#c62828]"
              />
              <input
                type="email"
                placeholder="Adresse e-mail *"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="px-4 py-3 rounded-lg bg-[#faf7f2] dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm text-[#1f1916] dark:text-[#f3ede6] focus:outline-none focus:border-[#c62828]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="px-4 py-3 rounded-lg bg-[#faf7f2] dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm text-[#1f1916] dark:text-[#f3ede6] focus:outline-none focus:border-[#c62828]"
              >
                {LEVITE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Pupitre / Instrument (ex: Alto, Piano)"
                value={pupitre}
                onChange={(e) => setPupitre(e.target.value)}
                className="px-4 py-3 rounded-lg bg-[#faf7f2] dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm text-[#1f1916] dark:text-[#f3ede6] focus:outline-none focus:border-[#c62828]"
              />
            </div>
            <input
              type="tel"
              placeholder="Téléphone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-4 py-3 rounded-lg bg-[#faf7f2] dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm text-[#1f1916] dark:text-[#f3ede6] focus:outline-none focus:border-[#c62828]"
            />
            <textarea
              rows={3}
              placeholder="Parlez-nous brièvement de votre parcours et de votre désir de servir..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-4 py-3 rounded-lg bg-[#faf7f2] dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm text-[#1f1916] dark:text-[#f3ede6] focus:outline-none focus:border-[#c62828]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-7 py-3 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white font-bold text-sm disabled:opacity-60"
            >
              {submitting ? 'Enregistrement...' : 'Envoyer ma candidature'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
};

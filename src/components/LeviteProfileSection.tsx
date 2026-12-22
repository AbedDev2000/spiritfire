import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Eye,
  FileText,
  Loader2,
  Music,
  Paperclip,
  Phone,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  X,
  XCircle,
} from 'lucide-react';
import type { AbsenceReportItem, LeviteProfileSummary, Rehearsal } from '../types';
import { api, type AuthUserProfile } from '../lib/api';

interface LeviteProfileSectionProps {
  authUser: AuthUserProfile;
  rehearsals: Rehearsal[];
  onProfileUpdated: () => Promise<void>;
  onNotify: (type: 'success' | 'error', title: string, message?: string) => void;
}

const SECTION_OPTIONS = [
  'Direction & Coordination',
  'Section Vocale — Soprano',
  'Section Vocale — Alto',
  'Section Vocale — Ténor',
  'Section Vocale — Basse',
  'Section Instrumentale — Claviers & Piano',
  'Section Instrumentale — Guitares & Basse',
  'Section Instrumentale — Batterie & Percussions',
  'Section Instrumentale — Cuivres & Vents',
  'Régie Son & Technique',
  'Médias & Communication',
  'Administration & Finances',
];

const getStatusMeta = (status: AbsenceReportItem['status']) => {
  if (status === 'approved') {
    return {
      label: 'Justifiée',
      className: 'bg-[#1b7f46]/10 text-[#1b7f46] dark:bg-[#4ade80]/15 dark:text-[#4ade80]',
      Icon: CheckCircle2,
    };
  }
  if (status === 'rejected') {
    return {
      label: 'Non justifiée',
      className: 'bg-[#c62828]/10 text-[#c62828] dark:bg-red-500/15 dark:text-red-300',
      Icon: XCircle,
    };
  }
  return {
    label: 'En attente',
    className: 'bg-[#f2be22]/20 text-[#8a6500] dark:bg-[#f2be22]/15 dark:text-[#f2be22]',
    Icon: Clock,
  };
};

export const LeviteProfileSection: React.FC<LeviteProfileSectionProps> = ({
  authUser,
  rehearsals,
  onProfileUpdated,
  onNotify,
}) => {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<LeviteProfileSummary | null>(null);
  const [absences, setAbsences] = useState<AbsenceReportItem[]>([]);

  // Edit profile state
  const [isEditing, setIsEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [section, setSection] = useState('');
  const [pupitre, setPupitre] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Absence form state
  const [selectedActivity, setSelectedActivity] = useState('custom');
  const [activityTitle, setActivityTitle] = useState('');
  const [absenceDate, setAbsenceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [submittingAbsence, setSubmittingAbsence] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const proofInputRef = useRef<HTMLInputElement>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [profileRes, absenceRes] = await Promise.all([
        api.levite.fetchProfile(),
        api.levite.fetchAbsences(),
      ]);
      setProfile(profileRes.profile);
      if (profileRes.profile?.member) {
        const m = profileRes.profile.member;
        const nameParts = (m.name || '').trim().split(/\s+/);
        setFirstName(m.firstName || nameParts[0] || '');
        setLastName(m.lastName || nameParts.slice(1).join(' ') || '');
        setSection(m.section || m.department || '');
        setPupitre(m.pupitre || '');
        setPhone(m.phone || '');
        setBio(m.bio || '');
        setAvatarUrl(m.avatar || '');
      }
      // Show only current member's own reports in personal space
      const ownMemberId = profileRes.profile?.member?.id;
      setAbsences(
        ownMemberId
          ? absenceRes.absences.filter((a) => a.memberId === ownMemberId)
          : absenceRes.absences
      );
    } catch (err) {
      onNotify(
        'error',
        'Chargement impossible',
        err instanceof Error ? err.message : 'Erreur lors du chargement de votre compte.'
      );
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('error', 'Format invalide', 'Veuillez sélectionner une image (JPG, PNG ou WebP).');
      return;
    }
    setUploadingAvatar(true);
    try {
      const uploaded = await api.uploadMedia(file);
      setAvatarUrl(uploaded.url);
      if (!isEditing) {
        await api.levite.updateProfile({ avatar: uploaded.url });
        await loadData();
        await onProfileUpdated();
        onNotify('success', 'Photo mise à jour', 'Votre photo de profil a bien été enregistrée.');
      } else {
        onNotify('success', 'Photo chargée', 'Cliquez sur Enregistrer pour confirmer la modification.');
      }
    } catch (err) {
      onNotify(
        'error',
        'Échec de l’envoi',
        err instanceof Error ? err.message : 'Impossible de téléverser cette image.'
      );
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.levite.updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        section: section.trim(),
        pupitre: pupitre.trim(),
        phone: phone.trim(),
        bio: bio.trim(),
        avatar: avatarUrl.trim(),
      });
      setIsEditing(false);
      await loadData();
      await onProfileUpdated();
      onNotify('success', 'Profil enregistré', 'Vos informations personnelles ont été mises à jour.');
    } catch (err) {
      onNotify(
        'error',
        'Enregistrement impossible',
        err instanceof Error ? err.message : 'Veuillez vérifier les informations saisies.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleActivityChange = (val: string) => {
    setSelectedActivity(val);
    if (val === 'custom') {
      setActivityTitle('');
      return;
    }
    const found = rehearsals.find((r) => r.id === val);
    if (found) {
      setActivityTitle(found.title);
      if (found.date && /^\d{4}-\d{2}-\d{2}$/.test(found.date)) {
        setAbsenceDate(found.date);
      }
    }
  };

  const handleSubmitAbsence = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = activityTitle.trim();
    const trimmedReason = reason.trim();
    if (title.length < 2 || !absenceDate.trim() || trimmedReason.length < 4) {
      onNotify(
        'error',
        'Champs incomplets',
        'Veuillez renseigner l’activité, la date et le motif de votre absence.'
      );
      return;
    }

    setSubmittingAbsence(true);
    try {
      let proofMediaId: string | null = null;
      let proofFileName: string | null = null;
      let proofFileSize: string | null = null;

      if (proofFile) {
        const uploaded = await api.uploadPrivateFile(proofFile, 'absence_proof');
        proofMediaId = uploaded.id;
        proofFileName = uploaded.fileName;
        proofFileSize = uploaded.sizeLabel;
      }

      await api.levite.createAbsence({
        activityTitle: title,
        absenceDate: absenceDate.trim(),
        reason: trimmedReason,
        proofMediaId,
        proofFileName,
        proofFileSize,
      });

      setSelectedActivity('custom');
      setActivityTitle('');
      setReason('');
      setProofFile(null);
      if (proofInputRef.current) proofInputRef.current.value = '';
      await loadData();
      onNotify(
        'success',
        'Absence signalée',
        'Votre justificatif a été transmis au Coordonnateur pour validation.'
      );
    } catch (err) {
      onNotify(
        'error',
        'Signalement refusé',
        err instanceof Error ? err.message : 'Impossible d’enregistrer votre signalement.'
      );
    } finally {
      setSubmittingAbsence(false);
    }
  };

  const handleDeleteAbsence = async (id: string) => {
    try {
      await api.levite.deleteAbsence(id);
      setPendingDeleteId(null);
      await loadData();
      onNotify('success', 'Signalement supprimé', 'Votre demande en attente a été retirée.');
    } catch (err) {
      onNotify(
        'error',
        'Suppression impossible',
        err instanceof Error ? err.message : 'Une erreur est survenue.'
      );
    }
  };

  if (loading) {
    return (
      <div className="p-10 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] flex items-center justify-center gap-3 text-sm text-[#6e5f56] dark:text-[#a8988d]">
        <Loader2 className="w-5 h-5 animate-spin text-[#c62828] dark:text-[#f2be22]" />
        <span>Chargement de votre compte Lévite...</span>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] space-y-3">
        <div className="flex items-center gap-2 text-[#c62828] dark:text-[#f2be22]">
          <AlertCircle className="w-5 h-5" />
          <h2 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
            Fiche Lévite non encore rattachée
          </h2>
        </div>
        <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
          Votre adresse <span className="font-semibold">{authUser.email}</span> est bien connectée, mais aucune fiche membre validée n’y est encore associée. Contactez le Coordonnateur ou l’Administrateur pour valider votre adhésion afin d’accéder à vos informations complètes et au signalement d’absences.
        </p>
      </div>
    );
  }

  const m = profile.member;
  const displayedFirst = m.firstName || (m.name || '').split(/\s+/)[0] || '—';
  const displayedLast = m.lastName || (m.name || '').split(/\s+/).slice(1).join(' ') || '—';
  const initials = (m.name || authUser.email || 'L')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="space-y-10">
      {/* Profile Identity Card */}
      <section className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] overflow-hidden">
        <div className="p-6 sm:p-8 flex flex-col md:flex-row gap-6 md:items-start justify-between border-b border-[#efe7dd] dark:border-[#241f1c]">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="relative group shrink-0">
              {avatarUrl || m.avatar ? (
                <img
                  src={avatarUrl || m.avatar}
                  alt={m.name}
                  className="w-24 h-24 rounded-2xl object-cover border-2 border-[#e6ddd2] dark:border-[#302823]"
                />
              ) : (
                <div className="w-24 h-24 rounded-2xl bg-[#1f1916] dark:bg-[#f2be22] text-[#faf7f2] dark:text-[#141110] flex items-center justify-center font-headline text-2xl font-bold">
                  {initials || <User className="w-8 h-8" />}
                </div>
              )}
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploadingAvatar}
                title="Changer la photo de profil"
                className="absolute -bottom-2 -right-2 w-9 h-9 rounded-xl bg-[#c62828] hover:bg-[#ad1f1f] text-white flex items-center justify-center shadow-md disabled:opacity-60"
              >
                {uploadingAvatar ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarSelected}
                className="hidden"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-headline text-2xl sm:text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                  {m.name}
                </h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#c62828]/10 dark:bg-[#f2be22]/15 text-[#c62828] dark:text-[#f2be22] text-xs font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {m.role}
                </span>
              </div>
              <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0]">{m.email}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6e5f56] dark:text-[#a8988d]">
                <span className="inline-flex items-center gap-1">
                  <Music className="w-3.5 h-3.5 text-[#c62828] dark:text-[#f2be22]" />
                  {m.section || m.department || 'Section non précisée'}
                </span>
                {m.pupitre && (
                  <span>Instrument / Pupitre : {m.pupitre}</span>
                )}
                {m.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" />
                    {m.phone}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsEditing((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#d8ccc0] dark:border-[#302823] text-xs font-bold text-[#3f342e] dark:text-[#d7ccc3] hover:bg-[#f0e8dd] dark:hover:bg-[#1f1a17] self-start"
          >
            {isEditing ? <X className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
            <span>{isEditing ? 'Annuler' : 'Modifier mes informations'}</span>
          </button>
        </div>

        {/* Attendance & Absence KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#efe7dd] dark:divide-[#241f1c] bg-[#faf7f2] dark:bg-[#141110]">
          <div className="p-5 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
              Présences validées
            </p>
            <p className="font-headline text-3xl font-bold text-[#1b7f46] dark:text-[#4ade80]">
              {profile.presentCount}
            </p>
            <p className="text-[11px] text-[#6e5f56] dark:text-[#9c8d82]">
              {profile.pendingPresentCount} en attente de validation
            </p>
          </div>

          <div className="p-5 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
              Total absences
            </p>
            <p className="font-headline text-3xl font-bold text-[#c62828] dark:text-red-400">
              {profile.absenceCount}
            </p>
            <p className="text-[11px] text-[#6e5f56] dark:text-[#9c8d82]">
              Signalements & non validées
            </p>
          </div>

          <div className="p-5 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
              Absences justifiées
            </p>
            <p className="font-headline text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
              {profile.justifiedAbsenceCount}
            </p>
            <p className="text-[11px] text-[#6e5f56] dark:text-[#9c8d82]">
              Approuvées par la coordination
            </p>
          </div>

          <div className="p-5 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
              Justificatifs en cours
            </p>
            <p className="font-headline text-3xl font-bold text-[#9a7200] dark:text-[#f2be22]">
              {profile.pendingAbsenceCount}
            </p>
            <p className="text-[11px] text-[#6e5f56] dark:text-[#9c8d82]">
              En cours d’examen
            </p>
          </div>
        </div>

        {/* Full details or edit form */}
        <div className="p-6 sm:p-8">
          {isEditing ? (
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                    Nom
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Ex. Malonga"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec] focus:outline-none focus:border-[#c62828] dark:focus:border-[#f2be22]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                    Prénom
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Ex. Grace"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec] focus:outline-none focus:border-[#c62828] dark:focus:border-[#f2be22]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                    Section
                  </label>
                  <input
                    type="text"
                    list="spiritfire-section-options"
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    placeholder="Ex. Section Vocale — Soprano"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec] focus:outline-none focus:border-[#c62828] dark:focus:border-[#f2be22]"
                  />
                  <datalist id="spiritfire-section-options">
                    {SECTION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt} />
                    ))}
                  </datalist>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                    Instrument / Pupitre
                  </label>
                  <input
                    type="text"
                    value={pupitre}
                    onChange={(e) => setPupitre(e.target.value)}
                    placeholder="Ex. Piano, Guitare basse, Soprano lead"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec] focus:outline-none focus:border-[#c62828] dark:focus:border-[#f2be22]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                    Téléphone
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+242 06..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec] focus:outline-none focus:border-[#c62828] dark:focus:border-[#f2be22]"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                  Présentation / Parcours
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Quelques lignes sur votre service au sein du collectif..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec] focus:outline-none focus:border-[#c62828] dark:focus:border-[#f2be22]"
                />
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 rounded-lg border border-[#d8ccc0] dark:border-[#302823] text-xs font-semibold text-[#3f342e] dark:text-[#d7ccc3]"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-xs font-bold disabled:opacity-60"
                >
                  {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Enregistrer mon profil</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
                  Nom
                </p>
                <p className="mt-1 text-sm font-semibold text-[#1f1916] dark:text-[#f7f2ec]">
                  {displayedLast}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
                  Prénom
                </p>
                <p className="mt-1 text-sm font-semibold text-[#1f1916] dark:text-[#f7f2ec]">
                  {displayedFirst}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
                  Section
                </p>
                <p className="mt-1 text-sm font-semibold text-[#1f1916] dark:text-[#f7f2ec]">
                  {m.section || m.department || 'À renseigner'}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
                  Instrument / Pupitre
                </p>
                <p className="mt-1 text-sm font-semibold text-[#1f1916] dark:text-[#f7f2ec]">
                  {m.pupitre || 'À renseigner'}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
                  Statut & Ancienneté
                </p>
                <p className="mt-1 text-sm font-semibold text-[#1f1916] dark:text-[#f7f2ec]">
                  {m.status} · Depuis {m.activeSince || '2025'}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
                  Téléphone
                </p>
                <p className="mt-1 text-sm font-semibold text-[#1f1916] dark:text-[#f7f2ec]">
                  {m.phone || 'À renseigner'}
                </p>
              </div>
              {m.bio && (
                <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-[#efe7dd] dark:border-[#241f1c]">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
                    Présentation
                  </p>
                  <p className="mt-1 text-sm text-[#3f342e] dark:text-[#d7ccc3] leading-relaxed">
                    {m.bio}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Absence Reporting & History */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Form */}
        <section className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-5 h-fit">
          <div className="space-y-1">
            <h3 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
              <span>Signaler une absence</span>
            </h3>
            <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">
              Votre motif et votre justificatif éventuel sont transmis de façon confidentielle au Coordonnateur.
            </p>
          </div>

          <form onSubmit={handleSubmitAbsence} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                Activité concernée
              </label>
              <select
                value={selectedActivity}
                onChange={(e) => handleActivityChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec] focus:outline-none focus:border-[#c62828] dark:focus:border-[#f2be22]"
              >
                <option value="custom">Saisir une activité manuellement</option>
                {rehearsals.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title} ({r.date})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                Intitulé de la séance ou événement
              </label>
              <input
                type="text"
                required
                value={activityTitle}
                onChange={(e) => setActivityTitle(e.target.value)}
                placeholder="Ex. Répétition générale concert"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec] focus:outline-none focus:border-[#c62828] dark:focus:border-[#f2be22]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                Date de l’absence
              </label>
              <input
                type="date"
                required
                value={absenceDate}
                onChange={(e) => setAbsenceDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec] focus:outline-none focus:border-[#c62828] dark:focus:border-[#f2be22]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                Motif de l’absence
              </label>
              <textarea
                rows={3}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Expliquez brièvement la raison (santé, mission, urgence familiale, études...)"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec] focus:outline-none focus:border-[#c62828] dark:focus:border-[#f2be22]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                Justificatif (PDF ou image, facultatif)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => proofInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-dashed border-[#c9bba9] dark:border-[#3a302a] text-xs font-semibold text-[#3f342e] dark:text-[#d7ccc3] hover:bg-[#faf7f2] dark:hover:bg-[#1f1a17]"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{proofFile ? 'Changer le fichier' : 'Joindre un justificatif'}</span>
                </button>
                {proofFile && (
                  <button
                    type="button"
                    onClick={() => {
                      setProofFile(null);
                      if (proofInputRef.current) proofInputRef.current.value = '';
                    }}
                    className="p-1.5 text-[#6e5f56] hover:text-[#c62828]"
                    title="Retirer le fichier"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              {proofFile && (
                <p className="inline-flex items-center gap-1.5 text-xs text-[#1b7f46] dark:text-[#4ade80]">
                  <Paperclip className="w-3.5 h-3.5" />
                  <span className="truncate max-w-[260px]">{proofFile.name}</span>
                </p>
              )}
              <input
                ref={proofInputRef}
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </div>

            <button
              type="submit"
              disabled={submittingAbsence}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-xs font-bold disabled:opacity-60"
            >
              {submittingAbsence ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>Transmettre au Coordonnateur</span>
            </button>
          </form>
        </section>

        {/* History */}
        <section className="lg:col-span-3 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
              <span>Historique de mes signalements</span>
            </h3>
            <span className="text-xs font-semibold text-[#6e5f56] dark:text-[#a8988d]">
              {absences.length} {absences.length > 1 ? 'signalements' : 'signalement'}
            </span>
          </div>

          {absences.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#f3ede4] dark:bg-[#171412] text-center space-y-2">
              <Calendar className="w-7 h-7 mx-auto text-[#8c7c70] dark:text-[#7a6b60]" />
              <p className="text-sm font-semibold text-[#3f342e] dark:text-[#d7ccc3]">
                Aucune absence signalée pour le moment
              </p>
              <p className="text-xs text-[#6e5f56] dark:text-[#9c8d82]">
                Si vous devez manquer une répétition ou un événement, utilisez le formulaire ci-contre.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {absences.map((item) => {
                const meta = getStatusMeta(item.status);
                const StatusIcon = meta.Icon;
                return (
                  <article
                    key={item.id}
                    className="p-5 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-xs font-bold uppercase tracking-wider text-[#c62828] dark:text-[#f2be22]">
                          {item.absenceDate}
                        </p>
                        <h4 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                          {item.activityTitle}
                        </h4>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold ${meta.className}`}
                      >
                        <StatusIcon className="w-3.5 h-3.5" />
                        {meta.label}
                      </span>
                    </div>

                    <p className="text-sm text-[#3f342e] dark:text-[#d7ccc3] whitespace-pre-line">
                      {item.reason}
                    </p>

                    {item.proofUrl && (
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#6e5f56] dark:text-[#a8988d]">
                          <Paperclip className="w-3.5 h-3.5" />
                          {item.proofFileName || 'Justificatif'}
                          {item.proofFileSize ? ` (${item.proofFileSize})` : ''}
                        </span>
                        <a
                          href={item.proofUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#c62828] dark:text-[#f2be22] hover:underline"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Consulter
                        </a>
                        {item.proofDownloadUrl && (
                          <a
                            href={item.proofDownloadUrl}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#3f342e] dark:text-[#d7ccc3] hover:underline"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Télécharger
                          </a>
                        )}
                      </div>
                    )}

                    {item.coordinatorNote && (
                      <div className="p-3 rounded-xl bg-[#f3ede4] dark:bg-[#1f1a17] text-xs space-y-1">
                        <p className="font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                          Réponse de la Coordination
                          {item.reviewedBy ? ` · ${item.reviewedBy}` : ''}
                        </p>
                        <p className="text-[#4d4038] dark:text-[#c7bab0]">{item.coordinatorNote}</p>
                      </div>
                    )}

                    {item.status === 'pending' && (
                      <div className="flex items-center justify-end pt-1">
                        {pendingDeleteId === item.id ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="text-xs text-[#c62828] dark:text-red-300 font-semibold">
                              Confirmer la suppression ?
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteAbsence(item.id)}
                              className="px-2.5 py-1 rounded bg-[#c62828] text-white text-xs font-bold"
                            >
                              Supprimer
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(null)}
                              className="px-2.5 py-1 rounded border border-[#d8ccc0] dark:border-[#302823] text-xs"
                            >
                              Non
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(item.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#6e5f56] hover:text-[#c62828] dark:text-[#9c8d82] dark:hover:text-red-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Retirer</span>
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

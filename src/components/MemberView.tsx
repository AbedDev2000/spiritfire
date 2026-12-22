import React, { useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Headphones,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  Music,
  RefreshCw,
  Shield,
  User,
  UserPlus,
  Video,
  XCircle,
} from 'lucide-react';
import {
  LEVITE_ROLES,
  type AttendanceRecord,
  type CommunityMember,
  type InternalDoc,
  type Rehearsal,
  type TrainingResource,
} from '../types';
import type { AuthUserProfile } from '../lib/api';
import { LeviteLibrarySection } from './LeviteLibrarySection';
import { LeviteAuthPanel } from './LeviteAuthPanel';
import { LeviteProfileSection } from './LeviteProfileSection';
import { ExecutiveBureauSection } from './ExecutiveBureauSection';

type MemberPortalTab = 'account' | 'resources' | 'bureau';

interface MemberViewProps {
  authUser: AuthUserProfile | null;
  linkedMember: CommunityMember | null;
  rehearsals: Rehearsal[];
  docs: InternalDoc[];
  resources: TrainingResource[];
  attendances: AttendanceRecord[];
  onSignIn: () => void;
  onSignOut: () => void;
  onRegisterMember: (payload: {
    name: string;
    email: string;
    role: string;
    pupitre?: string;
    department?: string;
    phone?: string;
    bio?: string;
  }) => Promise<void>;
  onAuthSynced: () => Promise<void>;
  onDeclareAttendance: (rehearsal: Rehearsal) => Promise<void>;
  onNotify: (type: 'success' | 'error', title: string, message?: string) => void;
}

export const MemberView: React.FC<MemberViewProps> = ({
  authUser,
  linkedMember,
  rehearsals,
  docs,
  resources,
  attendances,
  onSignIn,
  onSignOut,
  onRegisterMember,
  onAuthSynced,
  onDeclareAttendance,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<MemberPortalTab>('account');
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [reqName, setReqName] = useState(authUser?.displayName || '');
  const [reqRole, setReqRole] = useState<string>('Chantre');
  const [reqPupitre, setReqPupitre] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);

  const isAdmin = authUser?.role === 'admin';
  const isApprovedMember = Boolean(isAdmin || linkedMember?.approvalStatus === 'approved');
  const normalizedMemberRole = (linkedMember?.role || '').trim().toLowerCase();
  const isPromoterRole = Boolean(
    linkedMember?.approvalStatus === 'approved' &&
      (normalizedMemberRole === 'promoteur' ||
        normalizedMemberRole.includes('président fondateur') ||
        normalizedMemberRole.includes('president fondateur'))
  );
  const isPending = Boolean(authUser && !isApprovedMember && linkedMember?.approvalStatus === 'pending');
  const isRejected = Boolean(authUser && !isApprovedMember && linkedMember?.approvalStatus === 'rejected');

  const handleRefreshStatus = async () => {
    setCheckingStatus(true);
    try {
      await onAuthSynced();
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleQuickRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser) return;
    const name = reqName.trim() || authUser.displayName || authUser.email.split('@')[0];
    setSubmittingReq(true);
    try {
      await onRegisterMember({
        name,
        email: authUser.email,
        role: reqRole,
        pupitre: reqPupitre.trim() || undefined,
        phone: reqPhone.trim() || undefined,
      });
      await onAuthSynced();
    } finally {
      setSubmittingReq(false);
    }
  };

  const scrollToAuth = () => {
    const el = document.getElementById('levite-auth-panel');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      onSignIn();
    }
  };
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#e8dfd4] dark:border-[#241f1c] pb-6">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c62828] dark:text-[#f2be22]">
            {isPromoterRole ? 'Supervision Générale' : 'Espace Interne'}
          </p>
          <h1 className="font-headline text-3xl sm:text-4xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
            {isPromoterRole ? 'Tableau de bord du Promoteur' : 'Portail des Lévites'}
          </h1>
          <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0]">
            {isPromoterRole
              ? 'Bureau Exécutif, rapports trimestriels/annuels et supervision complète des activités et de la plateforme.'
              : 'Planning des répétitions, ressources de formation et déclarations de présence.'}
          </p>
        </div>

        {authUser ? (
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                {linkedMember?.name || authUser.displayName || authUser.email}
              </p>
              <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">{authUser.email}</p>
            </div>
            <button
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#d8ccc0] dark:border-[#302823] text-xs font-semibold text-[#3f342e] dark:text-[#d7ccc3] hover:bg-[#f0e8dd] dark:hover:bg-[#1f1a17]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Déconnexion</span>
            </button>
          </div>
        ) : (
          <button
            onClick={scrollToAuth}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-sm font-bold"
          >
            <LogIn className="w-4 h-4" />
            <span>Connexion / Créer un compte</span>
          </button>
        )}
      </header>

      {/* Sign-in & manual account creation options */}
      {!authUser && (
        <LeviteAuthPanel
          onGoogleSignIn={onSignIn}
          onRegisterMember={onRegisterMember}
          onAuthSynced={onAuthSynced}
          onNotify={onNotify}
        />
      )}

      {/* Approval Gate: unapproved authenticated users cannot access their Levite account */}
      {authUser && !isApprovedMember && (
        <section className="max-w-2xl mx-auto rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-8 sm:p-10 text-center space-y-6">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto ${
              isRejected
                ? 'bg-[#c62828]/10 text-[#c62828] dark:bg-red-500/15 dark:text-red-300'
                : 'bg-[#f2be22]/20 text-[#8a6500] dark:bg-[#f2be22]/15 dark:text-[#f2be22]'
            }`}
          >
            {isRejected ? <XCircle className="w-7 h-7" /> : <Clock className="w-7 h-7" />}
          </div>

          {isPending && (
            <div className="space-y-2.5">
              <h2 className="font-headline text-2xl sm:text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                Compte en attente d’approbation
              </h2>
              <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
                Votre demande d’adhésion en tant que{' '}
                <span className="font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                  {linkedMember?.role || 'Lévite'}
                </span>{' '}
                a bien été enregistrée. Par sécurité, vous ne pourrez accéder à votre compte, aux répétitions et à la bibliothèque qu’après approbation par l’<span className="font-semibold">Administrateur</span> ou le <span className="font-semibold">Coordonnateur</span>.
              </p>
              {linkedMember?.registrationDate && (
                <p className="text-xs text-[#6e5f56] dark:text-[#9c8d82]">
                  Demande envoyée le {linkedMember.registrationDate}
                </p>
              )}
            </div>
          )}

          {isRejected && (
            <div className="space-y-2.5">
              <h2 className="font-headline text-2xl sm:text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                Demande d’adhésion non approuvée
              </h2>
              <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
                Votre accès à l’espace Lévite n’a pas été validé par la direction du collectif.
              </p>
              {linkedMember?.rejectionReason && (
                <div className="p-3.5 rounded-xl bg-[#faf7f2] dark:bg-[#100e0d] border border-[#e6ddd2] dark:border-[#2a2420] text-xs text-[#4d4038] dark:text-[#c7bab0]">
                  <span className="font-bold">Motif :</span> {linkedMember.rejectionReason}
                </div>
              )}
            </div>
          )}

          {!linkedMember && (
            <div className="space-y-5 text-left">
              <div className="text-center space-y-2">
                <h2 className="font-headline text-2xl sm:text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                  Finaliser votre demande d’adhésion
                </h2>
                <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
                  Votre compte (<span className="font-semibold">{authUser.email}</span>) est connecté, mais n’est pas encore approuvé comme membre du collectif. Soumettez votre demande afin que l’Administrateur ou le Coordonnateur puisse la valider.
                </p>
              </div>

              <form onSubmit={handleQuickRegister} className="space-y-4 pt-2 border-t border-[#efe7dd] dark:border-[#241f1c]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                      Nom complet
                    </label>
                    <input
                      type="text"
                      required
                      value={reqName}
                      onChange={(e) => setReqName(e.target.value)}
                      placeholder="Ex. Grace Malonga"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                      Rôle demandé
                    </label>
                    <select
                      value={reqRole}
                      onChange={(e) => setReqRole(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec]"
                    >
                      {LEVITE_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                      Instrument / Pupitre (facultatif)
                    </label>
                    <input
                      type="text"
                      value={reqPupitre}
                      onChange={(e) => setReqPupitre(e.target.value)}
                      placeholder="Ex. Soprano, Piano, Basse..."
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                      Téléphone (facultatif)
                    </label>
                    <input
                      type="tel"
                      value={reqPhone}
                      onChange={(e) => setReqPhone(e.target.value)}
                      placeholder="+242 06..."
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submittingReq}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-xs font-bold disabled:opacity-60"
                >
                  {submittingReq ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                  <span>Envoyer ma demande d’approbation</span>
                </button>
              </form>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleRefreshStatus}
              disabled={checkingStatus}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1f1916] dark:bg-[#f2be22] text-[#faf7f2] dark:text-[#141110] text-xs font-bold disabled:opacity-60"
            >
              {checkingStatus ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>Vérifier mon statut</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#d8ccc0] dark:border-[#302823] text-xs font-semibold text-[#3f342e] dark:text-[#d7ccc3] hover:bg-[#f0e8dd] dark:hover:bg-[#1f1a17]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Se déconnecter</span>
            </button>
          </div>
        </section>
      )}

      {/* Promoter dedicated view: ONLY Executive Bureau & Platform Oversight (no member dashboard) */}
      {authUser && isApprovedMember && isPromoterRole && (
        <ExecutiveBureauSection
          authUser={authUser}
          promoterMode={true}
          onNotify={onNotify}
        />
      )}

      {/* Authenticated & Approved regular member portal navigation tabs */}
      {authUser && isApprovedMember && !isPromoterRole && (
        <nav
          aria-label="Sections de l’espace Lévite"
          className="flex flex-wrap gap-2 border-b border-[#e8dfd4] dark:border-[#241f1c] pb-3"
        >
          <button
            type="button"
            onClick={() => setActiveTab('account')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'account'
                ? 'bg-[#c62828] text-white'
                : 'bg-[#f3ede4] dark:bg-[#171412] text-[#3f342e] dark:text-[#d7ccc3] hover:bg-[#e8dfd4] dark:hover:bg-[#221d1a]'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Mon compte & Absences</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('resources')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'resources'
                ? 'bg-[#c62828] text-white'
                : 'bg-[#f3ede4] dark:bg-[#171412] text-[#3f342e] dark:text-[#d7ccc3] hover:bg-[#e8dfd4] dark:hover:bg-[#221d1a]'
            }`}
          >
            <Music className="w-4 h-4" />
            <span>Répétitions & Bibliothèque</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('bureau')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'bureau'
                ? 'bg-[#c62828] text-white'
                : 'bg-[#f3ede4] dark:bg-[#171412] text-[#3f342e] dark:text-[#d7ccc3] hover:bg-[#e8dfd4] dark:hover:bg-[#221d1a]'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Bureau Exécutif</span>
          </button>
        </nav>
      )}

      {/* Account & Absences Tab */}
      {authUser && isApprovedMember && !isPromoterRole && activeTab === 'account' && (
        <LeviteProfileSection
          authUser={authUser}
          rehearsals={rehearsals}
          onProfileUpdated={onAuthSynced}
          onNotify={onNotify}
        />
      )}

      {/* Executive Bureau Tab */}
      {authUser && isApprovedMember && !isPromoterRole && activeTab === 'bureau' && (
        <ExecutiveBureauSection
          authUser={authUser}
          onNotify={onNotify}
        />
      )}

      {/* Rehearsals, Library, Docs & Training (visible only when approved non-promoter or signed out preview) */}
      {(!authUser || (isApprovedMember && !isPromoterRole && activeTab === 'resources')) && (
        <>
          {/* Rehearsals */}
          <section className="space-y-5">
        <h2 className="font-headline text-2xl font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
          <Calendar className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
          <span>Répétitions à venir</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {rehearsals.map((r) => {
            const declared = attendances.find((a) => a.activityId === r.id);
            return (
              <div
                key={r.id}
                className="p-6 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#c62828] dark:text-[#f2be22]">
                    {r.isMandatory ? 'Obligatoire · ' : ''}{r.date}
                  </p>
                  <h3 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                    {r.title}
                  </h3>
                  <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">{r.time}</p>
                  <p className="text-xs text-[#6e5f56] dark:text-[#9c8d82] inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {r.location}
                  </p>
                </div>
                {declared ? (
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1b7f46] dark:text-[#4ade80]">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {declared.status === 'approved'
                        ? 'Présence validée'
                        : declared.status === 'rejected'
                          ? 'Absence / Non validée'
                          : 'Déclarée (en attente)'}
                    </span>
                  </p>
                ) : (
                  <button
                    onClick={() => (authUser ? onDeclareAttendance(r) : scrollToAuth())}
                    className="w-full py-2.5 rounded-lg bg-[#1f1916] dark:bg-[#f2be22] text-[#faf7f2] dark:text-[#141110] text-xs font-bold hover:opacity-90 transition-opacity"
                  >
                    {authUser ? 'Déclarer ma présence' : 'Se connecter pour pointer'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Levite Library: PDF scores/chords/lyrics, audio, video, YouTube */}
      <LeviteLibrarySection
        authUser={authUser}
        onSignIn={scrollToAuth}
        onNotify={onNotify}
      />

      {/* Docs & Training */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        <section className="space-y-4">
          <h2 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
            <span>Documents internes</span>
          </h2>
          <div className="space-y-3">
            {docs.map((d) => {
              const DocIcon =
                d.icon === 'calendar' || d.icon === 'calendar_month'
                  ? Calendar
                  : d.icon === 'music' || d.icon === 'queue_music'
                    ? Music
                    : d.icon === 'shield' || d.icon === 'gavel'
                      ? Shield
                      : FileText;
              return (
                <div
                  key={d.id}
                  className="p-4 rounded-xl bg-[#f3ede4] dark:bg-[#171412] flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-lg bg-[#c62828]/10 dark:bg-[#f2be22]/15 text-[#c62828] dark:text-[#f2be22] flex items-center justify-center shrink-0">
                    <DocIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-semibold text-sm text-[#1f1916] dark:text-[#f7f2ec] truncate">
                        {d.title}
                      </h3>
                      <span className="text-[11px] text-[#6e5f56] dark:text-[#9c8d82] shrink-0">
                        {d.fileSize}
                      </span>
                    </div>
                    <p className="text-xs text-[#5c4f47] dark:text-[#b8aaa0]">{d.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
            <span>Formations & Modules</span>
          </h2>
          <div className="space-y-3">
            {resources.map((res) => {
              const ResIcon =
                res.type === 'video' ? Video : res.type === 'audio' ? Headphones : FileText;
              return (
                <div
                  key={res.id}
                  className="p-4 rounded-xl bg-[#f3ede4] dark:bg-[#171412] flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-lg bg-[#c62828]/10 dark:bg-[#f2be22]/15 text-[#c62828] dark:text-[#f2be22] flex items-center justify-center shrink-0">
                    <ResIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-semibold text-sm text-[#1f1916] dark:text-[#f7f2ec] truncate">
                        {res.title}
                      </h3>
                      <span className="text-[11px] text-[#6e5f56] dark:text-[#9c8d82] shrink-0">
                        {res.duration}
                      </span>
                    </div>
                    <p className="text-xs text-[#5c4f47] dark:text-[#b8aaa0]">{res.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
        </>
      )}
    </div>
  );
};

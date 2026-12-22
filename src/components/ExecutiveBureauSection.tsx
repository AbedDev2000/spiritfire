import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Eye,
  FileText,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  Music,
  Paperclip,
  RefreshCw,
  Send,
  Shield,
  ShoppingBag,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AbsenceReportItem,
  CommunityMember,
  ExecutiveMessageItem,
  ExecutiveReportItem,
  PromoterPlatformSnapshot,
} from '../types';
import { api, type AuthUserProfile } from '../lib/api';

interface ExecutiveBureauSectionProps {
  authUser: AuthUserProfile;
  promoterMode?: boolean;
  onNotify: (type: 'success' | 'error', title: string, message?: string) => void;
}

interface BureauPermissions {
  isExecutiveMember: boolean;
  isCoordinator: boolean;
  isPromoter: boolean;
  isPromoterOnly?: boolean;
  isAdmin: boolean;
  canWriteReports: boolean;
  canReviewReports: boolean;
  canReviewAbsences: boolean;
  canApproveMembers: boolean;
  roleLabel: string;
}

interface BureauMember {
  id: string;
  name: string;
  role: string;
  avatar: string;
}

type BureauTab = 'overview' | 'chat' | 'reports' | 'absences' | 'members';

const QUARTER_OPTIONS = ['T1 (Jan - Mar)', 'T2 (Avr - Jun)', 'T3 (Jul - Sep)', 'T4 (Oct - Déc)'];

export const ExecutiveBureauSection: React.FC<ExecutiveBureauSectionProps> = ({
  authUser,
  promoterMode = false,
  onNotify,
}) => {
  const [loading, setLoading] = useState(true);
  const [forbiddenMessage, setForbiddenMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<BureauTab>(promoterMode ? 'overview' : 'chat');

  const [permissions, setPermissions] = useState<BureauPermissions | null>(null);
  const [bureauMembers, setBureauMembers] = useState<BureauMember[]>([]);
  const [membersToReview, setMembersToReview] = useState<CommunityMember[]>([]);
  const [platformSnapshot, setPlatformSnapshot] = useState<PromoterPlatformSnapshot | null>(null);
  const [rejectionDrafts, setRejectionDrafts] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<ExecutiveMessageItem[]>([]);
  const [reports, setReports] = useState<ExecutiveReportItem[]>([]);
  const [absences, setAbsences] = useState<AbsenceReportItem[]>([]);

  // Chat composer
  const [chatText, setChatText] = useState('');
  const [chatFile, setChatFile] = useState<File | null>(null);
  const [sendingChat, setSendingChat] = useState(false);
  const chatFileInputRef = useRef<HTMLInputElement>(null);

  // Report form
  const currentYear = new Date().getFullYear();
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportTitle, setReportTitle] = useState('');
  const [periodType, setPeriodType] = useState<'trimestriel' | 'annuel'>('trimestriel');
  const [periodLabel, setPeriodLabel] = useState(QUARTER_OPTIONS[0]);
  const [reportYear, setReportYear] = useState(currentYear);
  const [eventsSummary, setEventsSummary] = useState('');
  const [organizationStatus, setOrganizationStatus] = useState('');
  const [progressSummary, setProgressSummary] = useState('');
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [submittingReport, setSubmittingReport] = useState(false);
  const reportFileInputRef = useRef<HTMLInputElement>(null);

  // Review states
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [absenceNoteDrafts, setAbsenceNoteDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ kind: 'message' | 'report' | 'absence'; id: string | number } | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setForbiddenMessage(null);
    try {
      const data = await api.executive.fetchOverview();
      setPermissions(data.permissions);
      setBureauMembers(data.bureauMembers);
      setMembersToReview(data.membersToReview || []);
      setPlatformSnapshot(data.platformSnapshot || null);
      setMessages(data.messages);
      setReports(data.reports);
      setAbsences(data.absences);
      if (data.platformSnapshot && (promoterMode || data.permissions.isPromoterOnly)) {
        setActiveTab((prev) => (prev === 'chat' && promoterMode ? 'overview' : prev));
      } else if (!data.platformSnapshot) {
        setActiveTab((prev) => (prev === 'overview' ? 'chat' : prev));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Accès refusé.';
      if (msg.toLowerCase().includes('réservé') || msg.toLowerCase().includes('bureau')) {
        setForbiddenMessage(msg);
      } else {
        onNotify('error', 'Bureau Exécutif', msg);
      }
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim() && !chatFile) return;

    setSendingChat(true);
    try {
      let attachmentMediaId: string | null = null;
      let attachmentFileName: string | null = null;
      let attachmentMimeType: string | null = null;
      let attachmentFileSize: string | null = null;

      if (chatFile) {
        const uploaded = await api.uploadPrivateFile(chatFile, 'executive');
        attachmentMediaId = uploaded.id;
        attachmentFileName = uploaded.fileName;
        attachmentMimeType = uploaded.mimeType;
        attachmentFileSize = uploaded.sizeLabel;
      }

      const res = await api.executive.sendMessage({
        content: chatText.trim(),
        attachmentMediaId,
        attachmentFileName,
        attachmentMimeType,
        attachmentFileSize,
      });
      setMessages((prev) => [...prev, res.message]);
      setChatText('');
      setChatFile(null);
      if (chatFileInputRef.current) chatFileInputRef.current.value = '';
    } catch (err) {
      onNotify(
        'error',
        'Envoi impossible',
        err instanceof Error ? err.message : 'Erreur lors de l’envoi du message.'
      );
    } finally {
      setSendingChat(false);
    }
  };

  const handleDeleteMessage = async (id: number) => {
    setBusyId(`msg_${id}`);
    try {
      await api.executive.deleteMessage(id);
      setMessages((prev) => prev.filter((m) => m.id !== id));
      setConfirmDelete(null);
      onNotify('success', 'Message supprimé');
    } catch (err) {
      onNotify('error', 'Suppression impossible', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reportTitle.trim().length < 3) {
      onNotify('error', 'Titre requis', 'Veuillez indiquer un titre clair pour le rapport.');
      return;
    }

    setSubmittingReport(true);
    try {
      let attachmentMediaId: string | null = null;
      let attachmentFileName: string | null = null;
      let attachmentFileSize: string | null = null;

      if (reportFile) {
        const uploaded = await api.uploadPrivateFile(reportFile, 'executive');
        attachmentMediaId = uploaded.id;
        attachmentFileName = uploaded.fileName;
        attachmentFileSize = uploaded.sizeLabel;
      }

      const finalPeriodLabel = periodType === 'annuel' ? `Année ${reportYear}` : periodLabel;
      const res = await api.executive.createReport({
        title: reportTitle.trim(),
        periodType,
        periodLabel: finalPeriodLabel,
        year: Number(reportYear),
        eventsSummary: eventsSummary.trim(),
        organizationStatus: organizationStatus.trim(),
        progressSummary: progressSummary.trim(),
        attachmentMediaId,
        attachmentFileName,
        attachmentFileSize,
      });

      setReports((prev) => [res.report, ...prev]);
      setReportTitle('');
      setEventsSummary('');
      setOrganizationStatus('');
      setProgressSummary('');
      setReportFile(null);
      if (reportFileInputRef.current) reportFileInputRef.current.value = '';
      setShowReportForm(false);
      onNotify('success', 'Rapport transmis', 'Votre rapport a été envoyé au Promoteur.');
    } catch (err) {
      onNotify(
        'error',
        'Envoi impossible',
        err instanceof Error ? err.message : 'Impossible de soumettre ce rapport.'
      );
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleReviewReport = async (report: ExecutiveReportItem) => {
    setBusyId(report.id);
    try {
      const res = await api.executive.reviewReport(
        report.id,
        'reviewed',
        feedbackDrafts[report.id] ?? report.promoterFeedback ?? ''
      );
      setReports((prev) => prev.map((r) => (r.id === report.id ? res.report : r)));
      onNotify('success', 'Rapport validé', 'Votre retour a été enregistré pour la Coordination.');
    } catch (err) {
      onNotify('error', 'Validation impossible', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteReport = async (id: string) => {
    setBusyId(id);
    try {
      await api.executive.deleteReport(id);
      setReports((prev) => prev.filter((r) => r.id !== id));
      setConfirmDelete(null);
      onNotify('success', 'Rapport supprimé');
    } catch (err) {
      onNotify('error', 'Suppression impossible', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewAbsence = async (
    item: AbsenceReportItem,
    status: 'approved' | 'rejected'
  ) => {
    setBusyId(item.id);
    try {
      const res = await api.levite.reviewAbsence(
        item.id,
        status,
        absenceNoteDrafts[item.id] ?? item.coordinatorNote ?? ''
      );
      setAbsences((prev) => prev.map((a) => (a.id === item.id ? res.absence : a)));
      onNotify(
        'success',
        status === 'approved' ? 'Absence justifiée' : 'Absence non justifiée',
        `La décision a été enregistrée pour ${item.memberName}.`
      );
    } catch (err) {
      onNotify('error', 'Mise à jour impossible', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAbsence = async (id: string) => {
    setBusyId(id);
    try {
      await api.levite.deleteAbsence(id);
      setAbsences((prev) => prev.filter((a) => a.id !== id));
      setConfirmDelete(null);
      onNotify('success', 'Signalement supprimé');
    } catch (err) {
      onNotify('error', 'Suppression impossible', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateMemberApproval = async (
    member: CommunityMember,
    approvalStatus: 'approved' | 'rejected'
  ) => {
    setBusyId(`mem_${member.id}`);
    try {
      const res = await api.executive.updateMemberStatus(
        member.id,
        approvalStatus,
        approvalStatus === 'rejected' ? rejectionDrafts[member.id]?.trim() || undefined : undefined
      );
      setMembersToReview((prev) => prev.map((m) => (m.id === member.id ? res.member : m)));
      onNotify(
        'success',
        approvalStatus === 'approved' ? 'Membre approuvé' : 'Demande refusée',
        approvalStatus === 'approved'
          ? `${member.name} peut désormais accéder à son compte Lévite.`
          : `La demande de ${member.name} a été refusée.`
      );
      if (approvalStatus === 'approved') {
        await loadOverview();
      }
    } catch (err) {
      onNotify('error', 'Action impossible', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="p-10 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] flex items-center justify-center gap-3 text-sm text-[#6e5f56] dark:text-[#a8988d]">
        <Loader2 className="w-5 h-5 animate-spin text-[#c62828] dark:text-[#f2be22]" />
        <span>Ouverture de l’espace Bureau Exécutif...</span>
      </div>
    );
  }

  if (forbiddenMessage || !permissions) {
    return (
      <section className="p-8 sm:p-10 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#c62828]/10 dark:bg-[#f2be22]/15 text-[#c62828] dark:text-[#f2be22] flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <div className="space-y-2 max-w-xl mx-auto">
          <h2 className="font-headline text-2xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
            Espace réservé au Bureau Exécutif
          </h2>
          <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
            {forbiddenMessage ||
              'Cet espace confidentiel est exclusivement accessible aux membres validés du Bureau Exécutif : Promoteur, Coordonnateur, DT, DA, Trésorière, Caissière et Chargé de communication.'}
          </p>
        </div>
      </section>
    );
  }

  const pendingAbsencesCount = absences.filter((a) => a.status === 'pending').length;
  const pendingMembersCount = membersToReview.filter((m) => m.approvalStatus === 'pending').length;

  return (
    <div className="space-y-8">
      {/* Bureau Header */}
      <section className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c62828] dark:text-[#f2be22]">
              Gouvernance confidentielle
            </p>
            <h2 className="font-headline text-2xl sm:text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
              <Shield className="w-6 h-6 text-[#c62828] dark:text-[#f2be22]" />
              <span>Bureau Exécutif</span>
            </h2>
            <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">
              Votre rôle actif : <span className="font-bold text-[#1f1916] dark:text-[#f7f2ec]">{permissions.roleLabel}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#d8ccc0] dark:border-[#302823] text-xs font-bold text-[#3f342e] dark:text-[#d7ccc3] hover:bg-[#f0e8dd] dark:hover:bg-[#1f1a17] self-start"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Actualiser</span>
          </button>
        </div>

        {/* Bureau Members Strip */}
        <div className="space-y-2.5 pt-4 border-t border-[#efe7dd] dark:border-[#241f1c]">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
            <Users className="w-3.5 h-3.5" />
            <span>Composition active ({bureauMembers.length})</span>
          </p>
          {bureauMembers.length === 0 ? (
            <p className="text-xs text-[#6e5f56] dark:text-[#9c8d82]">
              Les membres approuvés portant les rôles Coordo, DT, DA, Trésorière, Caissière, Chargé de communication ou Promoteur apparaîtront ici.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2.5">
              {bureauMembers.map((bm) => (
                <div
                  key={bm.id}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#faf7f2] dark:bg-[#100e0d] border border-[#e6ddd2] dark:border-[#2a2420]"
                >
                  {bm.avatar ? (
                    <img src={bm.avatar} alt={bm.name} className="w-6 h-6 rounded-lg object-cover" />
                  ) : (
                    <div className="w-6 h-6 rounded-lg bg-[#1f1916] dark:bg-[#f2be22] text-[#faf7f2] dark:text-[#141110] flex items-center justify-center text-[10px] font-bold">
                      {bm.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="leading-tight">
                    <p className="text-xs font-bold text-[#1f1916] dark:text-[#f7f2ec]">{bm.name}</p>
                    <p className="text-[10px] text-[#6e5f56] dark:text-[#a8988d]">{bm.role}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#e8dfd4] dark:border-[#241f1c] pb-3">
        {platformSnapshot && (
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'overview'
                ? 'bg-[#c62828] text-white'
                : 'bg-[#f3ede4] dark:bg-[#171412] text-[#3f342e] dark:text-[#d7ccc3] hover:bg-[#e8dfd4] dark:hover:bg-[#221d1a]'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Vue d’ensemble Plateforme</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
            activeTab === 'chat'
              ? 'bg-[#c62828] text-white'
              : 'bg-[#f3ede4] dark:bg-[#171412] text-[#3f342e] dark:text-[#d7ccc3] hover:bg-[#e8dfd4] dark:hover:bg-[#221d1a]'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Messagerie & Fichiers ({messages.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reports')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
            activeTab === 'reports'
              ? 'bg-[#c62828] text-white'
              : 'bg-[#f3ede4] dark:bg-[#171412] text-[#3f342e] dark:text-[#d7ccc3] hover:bg-[#e8dfd4] dark:hover:bg-[#221d1a]'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Rapports au Promoteur ({reports.length})</span>
        </button>

        {permissions.canReviewAbsences && (
          <button
            type="button"
            onClick={() => setActiveTab('absences')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'absences'
                ? 'bg-[#c62828] text-white'
                : 'bg-[#f3ede4] dark:bg-[#171412] text-[#3f342e] dark:text-[#d7ccc3] hover:bg-[#e8dfd4] dark:hover:bg-[#221d1a]'
            }`}
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>
              Absences à traiter ({pendingAbsencesCount} en attente)
            </span>
          </button>
        )}

        {permissions.canApproveMembers && (
          <button
            type="button"
            onClick={() => setActiveTab('members')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'members'
                ? 'bg-[#c62828] text-white'
                : 'bg-[#f3ede4] dark:bg-[#171412] text-[#3f342e] dark:text-[#d7ccc3] hover:bg-[#e8dfd4] dark:hover:bg-[#221d1a]'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>
              Adhésions ({pendingMembersCount} en attente)
            </span>
          </button>
        )}
      </div>

      {/* TAB 0: Promoter Platform Oversight Dashboard */}
      {activeTab === 'overview' && platformSnapshot && (
        <div className="space-y-8">
          {platformSnapshot.activities.reportsPendingReview > 0 && (
            <div className="rounded-2xl bg-[#f2be22]/15 dark:bg-[#f2be22]/10 border border-[#e3b019]/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <FileText className="w-5 h-5 text-[#8a6500] dark:text-[#f2be22] shrink-0" />
                <p className="text-sm font-semibold text-[#1f1916] dark:text-[#f7f2ec]">
                  {platformSnapshot.activities.reportsPendingReview} rapport
                  {platformSnapshot.activities.reportsPendingReview > 1 ? 's' : ''} du Coordonnateur en attente de votre examen.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('reports')}
                className="px-4 py-2 rounded-lg bg-[#1f1916] dark:bg-[#f2be22] text-[#faf7f2] dark:text-[#141110] text-xs font-bold self-start sm:self-auto"
              >
                Examiner les rapports
              </button>
            </div>
          )}

          {/* Audience KPIs */}
          <section className="space-y-3">
            <h3 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
              <span>Fréquentation de la plateforme</span>
            </h3>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Visites totales', value: platformSnapshot.visits.total.toLocaleString('fr-FR') },
                { label: 'Aujourd’hui', value: platformSnapshot.visits.today.toLocaleString('fr-FR') },
                { label: 'Ce mois', value: platformSnapshot.visits.thisMonth.toLocaleString('fr-FR') },
                { label: 'Cette année', value: platformSnapshot.visits.thisYear.toLocaleString('fr-FR') },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-5 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] space-y-1"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
                    {stat.label}
                  </p>
                  <p className="font-headline text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Collective & Discipline KPIs */}
          <section className="space-y-3">
            <h3 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
              <Users className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
              <span>Vie du collectif & Discipline</span>
            </h3>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
                  Membres approuvés
                </p>
                <p className="font-headline text-3xl font-bold text-[#1b7f46] dark:text-[#4ade80]">
                  {platformSnapshot.members.approved}
                </p>
                <p className="text-[11px] text-[#6e5f56] dark:text-[#9c8d82]">
                  Sur {platformSnapshot.members.total} inscrits
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
                  Adhésions en attente
                </p>
                <p className="font-headline text-3xl font-bold text-[#9a7200] dark:text-[#f2be22]">
                  {platformSnapshot.members.pending}
                </p>
                <p className="text-[11px] text-[#6e5f56] dark:text-[#9c8d82]">
                  {platformSnapshot.members.rejected} refusée{platformSnapshot.members.rejected > 1 ? 's' : ''}
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
                  Présences validées
                </p>
                <p className="font-headline text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                  {platformSnapshot.activities.attendancesApproved}
                </p>
                <p className="text-[11px] text-[#6e5f56] dark:text-[#9c8d82]">
                  {platformSnapshot.activities.attendancesPending} en attente
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
                  Absences signalées
                </p>
                <p className="font-headline text-3xl font-bold text-[#c62828] dark:text-red-400">
                  {platformSnapshot.activities.absencesTotal}
                </p>
                <p className="text-[11px] text-[#6e5f56] dark:text-[#9c8d82]">
                  {platformSnapshot.activities.absencesPending} à traiter
                </p>
              </div>
            </div>
          </section>

          {/* Content & Shop Finances */}
          <section className="space-y-3">
            <h3 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
              <Music className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
              <span>État des contenus & Boutique</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
              {[
                { label: 'Chants', value: platformSnapshot.platformContent.tracks },
                { label: 'Albums', value: platformSnapshot.platformContent.albums },
                { label: 'Vidéos', value: platformSnapshot.platformContent.videos },
                { label: 'Photos galerie', value: platformSnapshot.platformContent.galleryPhotos },
                { label: 'Articles blog', value: platformSnapshot.platformContent.blogPosts },
                { label: 'Ressources Lévites', value: platformSnapshot.platformContent.leviteResources },
                { label: 'Événements', value: platformSnapshot.activities.eventsCount },
                { label: 'Répétitions', value: platformSnapshot.activities.rehearsalsCount },
                { label: 'Messages contact', value: platformSnapshot.platformContent.contactMessagesCount },
                {
                  label: 'Revenus boutique',
                  value: `${platformSnapshot.platformContent.revenueFcfa.toLocaleString('fr-FR')} FCFA`,
                },
              ].map((cell) => (
                <div
                  key={cell.label}
                  className="p-4 rounded-xl bg-[#faf7f2] dark:bg-[#141110] border border-[#e8dfd4] dark:border-[#241f1c] space-y-1"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
                    {cell.label}
                  </p>
                  <p className="text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                    {cell.value}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Events & Rehearsals + Orders & Contact Messages */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-5 space-y-4">
              <h4 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
                <span>Événements & Répétitions</span>
              </h4>
              {platformSnapshot.recentEvents.length === 0 && platformSnapshot.recentRehearsals.length === 0 ? (
                <p className="text-xs text-[#6e5f56] dark:text-[#9c8d82]">
                  Aucune activité enregistrée pour le moment.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {platformSnapshot.recentEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-3.5 rounded-xl bg-[#faf7f2] dark:bg-[#100e0d] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold uppercase text-[#c62828] dark:text-[#f2be22]">
                          {ev.tag} · {ev.date}
                        </p>
                        <p className="text-sm font-bold text-[#1f1916] dark:text-[#f7f2ec] truncate">
                          {ev.title}
                        </p>
                        <p className="text-[11px] text-[#6e5f56] dark:text-[#9c8d82] truncate">
                          {ev.location}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[#3f342e] dark:text-[#d7ccc3] shrink-0">
                        {ev.registeredCount}/{ev.maxSeats}
                      </span>
                    </div>
                  ))}
                  {platformSnapshot.recentRehearsals.map((rh) => (
                    <div
                      key={rh.id}
                      className="p-3.5 rounded-xl bg-[#f3ede4] dark:bg-[#1a1614] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold uppercase text-[#6e5f56] dark:text-[#a8988d]">
                          Répétition{rh.isMandatory ? ' obligatoire' : ''} · {rh.date}
                        </p>
                        <p className="text-sm font-bold text-[#1f1916] dark:text-[#f7f2ec] truncate">
                          {rh.title}
                        </p>
                        <p className="text-[11px] text-[#6e5f56] dark:text-[#9c8d82] truncate">
                          {rh.time} · {rh.location}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-5 space-y-5">
              <div className="space-y-3">
                <h4 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
                  <span>Dernières commandes ({platformSnapshot.platformContent.ordersCount})</span>
                </h4>
                {platformSnapshot.recentOrders.length === 0 ? (
                  <p className="text-xs text-[#6e5f56] dark:text-[#9c8d82]">Aucune commande enregistrée.</p>
                ) : (
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {platformSnapshot.recentOrders.map((ord) => (
                      <div
                        key={ord.id}
                        className="p-3 rounded-xl bg-[#faf7f2] dark:bg-[#100e0d] flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#1f1916] dark:text-[#f7f2ec] truncate">
                            {ord.customerName}
                          </p>
                          <p className="text-[#6e5f56] dark:text-[#9c8d82]">
                            {new Date(ord.createdAt).toLocaleDateString('fr-FR')}
                          </p>
                        </div>
                        <span className="font-bold text-[#1b7f46] dark:text-[#4ade80] shrink-0">
                          {ord.totalAmount.toLocaleString('fr-FR')} FCFA
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-3 border-t border-[#efe7dd] dark:border-[#241f1c]">
                <h4 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
                  <Mail className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
                  <span>Messages reçus ({platformSnapshot.platformContent.contactMessagesCount})</span>
                </h4>
                {platformSnapshot.recentContacts.length === 0 ? (
                  <p className="text-xs text-[#6e5f56] dark:text-[#9c8d82]">Aucun message de contact.</p>
                ) : (
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {platformSnapshot.recentContacts.map((c) => (
                      <div
                        key={c.id}
                        className="p-3 rounded-xl bg-[#faf7f2] dark:bg-[#100e0d] text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-[#1f1916] dark:text-[#f7f2ec] truncate">{c.subject}</p>
                          <span className="text-[#6e5f56] dark:text-[#9c8d82] shrink-0">
                            {new Date(c.createdAt).toLocaleDateString('fr-FR')}
                          </span>
                        </div>
                        <p className="text-[#5c4f47] dark:text-[#b8aaa0] truncate">
                          {c.name} ({c.email})
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Complete Member Directory & Attendance */}
          <section className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] overflow-hidden">
            <div className="p-5 border-b border-[#efe7dd] dark:border-[#241f1c] flex items-center justify-between gap-2">
              <h4 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                Effectif complet & Assiduité
              </h4>
              <span className="text-xs font-semibold text-[#6e5f56] dark:text-[#a8988d]">
                {platformSnapshot.memberDirectory.length} membres
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#faf7f2] dark:bg-[#12100f] text-[#6e5f56] dark:text-[#9c8d82] uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3 font-bold">Membre</th>
                    <th className="px-4 py-3 font-bold">Rôle</th>
                    <th className="px-4 py-3 font-bold">Section</th>
                    <th className="px-4 py-3 font-bold">Statut</th>
                    <th className="px-4 py-3 font-bold text-right">Présences</th>
                    <th className="px-4 py-3 font-bold text-right">Absences</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#efe7dd] dark:divide-[#241f1c]">
                  {platformSnapshot.memberDirectory.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-[#6e5f56] dark:text-[#9c8d82]">
                        Aucun membre enregistré.
                      </td>
                    </tr>
                  ) : (
                    platformSnapshot.memberDirectory.map((mem) => (
                      <tr key={mem.id} className="hover:bg-[#faf7f2]/60 dark:hover:bg-[#1f1a17]/60">
                        <td className="px-4 py-3 font-bold text-[#1f1916] dark:text-[#f7f2ec] whitespace-nowrap">
                          {mem.name}
                        </td>
                        <td className="px-4 py-3 text-[#c62828] dark:text-[#f2be22] font-semibold whitespace-nowrap">
                          {mem.role}
                        </td>
                        <td className="px-4 py-3 text-[#5c4f47] dark:text-[#b8aaa0] whitespace-nowrap">
                          {mem.section || '—'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              mem.approvalStatus === 'approved'
                                ? 'bg-[#1b7f46]/10 text-[#1b7f46] dark:bg-[#4ade80]/15 dark:text-[#4ade80]'
                                : mem.approvalStatus === 'rejected'
                                  ? 'bg-[#c62828]/10 text-[#c62828] dark:bg-red-500/15 dark:text-red-300'
                                  : 'bg-[#f2be22]/20 text-[#8a6500] dark:bg-[#f2be22]/15 dark:text-[#f2be22]'
                            }`}
                          >
                            {mem.approvalStatus === 'approved'
                              ? 'Approuvé'
                              : mem.approvalStatus === 'rejected'
                                ? 'Refusé'
                                : 'En attente'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-[#1b7f46] dark:text-[#4ade80]">
                          {mem.presentCount}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-[#c62828] dark:text-red-400">
                          {mem.absenceCount}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 1: Messaging & Files */}
      {activeTab === 'chat' && (
        <section className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] overflow-hidden flex flex-col">
          <div className="p-5 sm:p-6 space-y-4 max-h-[520px] overflow-y-auto bg-[#faf7f2] dark:bg-[#12100f]">
            {messages.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <MessageSquare className="w-8 h-8 mx-auto text-[#8c7c70] dark:text-[#7a6b60]" />
                <p className="text-sm font-semibold text-[#3f342e] dark:text-[#d7ccc3]">
                  Aucun échange pour le moment
                </p>
                <p className="text-xs text-[#6e5f56] dark:text-[#9c8d82]">
                  Envoyez un message ou partagez un document confidentiel (PDF, image, audio, vidéo) avec le Bureau Exécutif.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isOwn = msg.senderUid === authUser.uid;
                const canDelete = isOwn || permissions.isAdmin || permissions.isPromoter;
                const isImage = msg.attachmentMimeType?.startsWith('image/');
                const isAudio = msg.attachmentMimeType?.startsWith('audio/');
                const isVideo = msg.attachmentMimeType?.startsWith('video/');
                const dateLabel = new Date(msg.createdAt).toLocaleString('fr-FR', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${isOwn ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isOwn && (
                      msg.senderAvatar ? (
                        <img
                          src={msg.senderAvatar}
                          alt={msg.senderName}
                          className="w-9 h-9 rounded-xl object-cover shrink-0 mt-1"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-xl bg-[#1f1916] dark:bg-[#f2be22] text-[#faf7f2] dark:text-[#141110] flex items-center justify-center text-xs font-bold shrink-0 mt-1">
                          {msg.senderName.slice(0, 1).toUpperCase()}
                        </div>
                      )
                    )}

                    <div
                      className={`max-w-[85%] sm:max-w-[70%] rounded-2xl p-4 space-y-2 border ${
                        isOwn
                          ? 'bg-[#1f1916] dark:bg-[#2a221d] text-[#faf7f2] border-[#1f1916] dark:border-[#3a2f28]'
                          : 'bg-white dark:bg-[#1a1614] text-[#1f1916] dark:text-[#f7f2ec] border-[#e6ddd2] dark:border-[#2a2420]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-bold">{msg.senderName}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded font-semibold ${
                              isOwn
                                ? 'bg-[#f2be22]/20 text-[#f2be22]'
                                : 'bg-[#c62828]/10 text-[#c62828] dark:bg-[#f2be22]/15 dark:text-[#f2be22]'
                            }`}
                          >
                            {msg.senderRole}
                          </span>
                          <span className={isOwn ? 'text-[#c9bbb0]' : 'text-[#6e5f56] dark:text-[#9c8d82]'}>
                            {dateLabel}
                          </span>
                        </div>
                        {canDelete && (
                          confirmDelete?.kind === 'message' && confirmDelete.id === msg.id ? (
                            <div className="inline-flex items-center gap-1.5 text-[11px]">
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(msg.id)}
                                disabled={busyId === `msg_${msg.id}`}
                                className="px-2 py-0.5 rounded bg-[#c62828] text-white font-bold"
                              >
                                Oui
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDelete(null)}
                                className="underline opacity-80"
                              >
                                Non
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDelete({ kind: 'message', id: msg.id })}
                              title="Supprimer ce message"
                              className="opacity-60 hover:opacity-100 hover:text-red-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>

                      {msg.content && (
                        <p className="text-sm whitespace-pre-line leading-relaxed">{msg.content}</p>
                      )}

                      {msg.attachmentUrl && (
                        <div className="pt-2 space-y-2">
                          {isImage && (
                            <img
                              src={msg.attachmentUrl}
                              alt={msg.attachmentFileName || 'Pièce jointe'}
                              className="max-h-60 rounded-xl object-cover border border-black/10 dark:border-white/10"
                            />
                          )}
                          {isAudio && (
                            <audio controls src={msg.attachmentUrl} className="w-full max-w-sm h-9" />
                          )}
                          {isVideo && (
                            <video
                              controls
                              src={msg.attachmentUrl}
                              className="max-h-60 rounded-xl w-full max-w-md bg-black"
                            />
                          )}
                          <div className="flex flex-wrap items-center gap-3 text-xs">
                            <span className="inline-flex items-center gap-1 opacity-85">
                              <Paperclip className="w-3.5 h-3.5" />
                              {msg.attachmentFileName || 'Fichier joint'}
                              {msg.attachmentFileSize ? ` (${msg.attachmentFileSize})` : ''}
                            </span>
                            <a
                              href={msg.attachmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`inline-flex items-center gap-1 font-bold hover:underline ${
                                isOwn ? 'text-[#f2be22]' : 'text-[#c62828] dark:text-[#f2be22]'
                              }`}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Ouvrir
                            </a>
                            {msg.attachmentDownloadUrl && (
                              <a
                                href={msg.attachmentDownloadUrl}
                                className="inline-flex items-center gap-1 font-bold hover:underline opacity-90"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Télécharger
                              </a>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSendMessage}
            className="p-4 sm:p-5 border-t border-[#e6ddd2] dark:border-[#26201c] space-y-3 bg-white dark:bg-[#171412]"
          >
            {chatFile && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#f3ede4] dark:bg-[#1f1a17] text-xs font-semibold text-[#1f1916] dark:text-[#f7f2ec]">
                <Paperclip className="w-3.5 h-3.5 text-[#c62828] dark:text-[#f2be22]" />
                <span className="truncate max-w-[260px]">{chatFile.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setChatFile(null);
                    if (chatFileInputRef.current) chatFileInputRef.current.value = '';
                  }}
                  className="hover:text-[#c62828]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5">
              <textarea
                rows={2}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Écrire un message au Bureau Exécutif..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec] focus:outline-none focus:border-[#c62828] dark:focus:border-[#f2be22] resize-none"
              />
              <div className="flex sm:flex-col justify-end gap-2">
                <button
                  type="button"
                  onClick={() => chatFileInputRef.current?.click()}
                  title="Joindre un fichier (PDF, image, audio, vidéo)"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#d8ccc0] dark:border-[#302823] text-xs font-bold text-[#3f342e] dark:text-[#d7ccc3] hover:bg-[#f0e8dd] dark:hover:bg-[#1f1a17]"
                >
                  <Paperclip className="w-4 h-4" />
                  <span className="sm:hidden">Fichier</span>
                </button>
                <button
                  type="submit"
                  disabled={sendingChat || (!chatText.trim() && !chatFile)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-xs font-bold disabled:opacity-50"
                >
                  {sendingChat ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>Envoyer</span>
                </button>
              </div>
              <input
                ref={chatFileInputRef}
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp,audio/*,video/*"
                onChange={(e) => setChatFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </div>
          </form>
        </section>
      )}

      {/* TAB 2: Quarterly & Annual Reports to the Promoter */}
      {activeTab === 'reports' && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                Rapports trimestriels et annuels au Promoteur
              </h3>
              <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">
                État des événements, organisation interne et avancement global du collectif Spirit-Fire.
              </p>
            </div>
            {permissions.canWriteReports && (
              <button
                type="button"
                onClick={() => setShowReportForm((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-xs font-bold self-start"
              >
                {showReportForm ? <X className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                <span>{showReportForm ? 'Fermer le formulaire' : 'Nouveau rapport'}</span>
              </button>
            )}
          </div>

          {showReportForm && permissions.canWriteReports && (
            <form
              onSubmit={handleCreateReport}
              className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5 sm:col-span-3">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                    Titre du rapport
                  </label>
                  <input
                    type="text"
                    required
                    value={reportTitle}
                    onChange={(e) => setReportTitle(e.target.value)}
                    placeholder="Ex. Bilan des activités du 1er trimestre"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                    Périodicité
                  </label>
                  <select
                    value={periodType}
                    onChange={(e) => setPeriodType(e.target.value as 'trimestriel' | 'annuel')}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec]"
                  >
                    <option value="trimestriel">Rapport trimestriel</option>
                    <option value="annuel">Rapport annuel</option>
                  </select>
                </div>
                {periodType === 'trimestriel' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                      Trimestre
                    </label>
                    <select
                      value={periodLabel}
                      onChange={(e) => setPeriodLabel(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec]"
                    >
                      {QUARTER_OPTIONS.map((q) => (
                        <option key={q} value={q}>
                          {q}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                    Année
                  </label>
                  <input
                    type="number"
                    min={2020}
                    max={2100}
                    value={reportYear}
                    onChange={(e) => setReportYear(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                    État des événements
                  </label>
                  <textarea
                    rows={4}
                    value={eventsSummary}
                    onChange={(e) => setEventsSummary(e.target.value)}
                    placeholder="Concerts, veillées, répétitions réalisées et résultats..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                    Organisation & Discipline
                  </label>
                  <textarea
                    rows={4}
                    value={organizationStatus}
                    onChange={(e) => setOrganizationStatus(e.target.value)}
                    placeholder="Ponctualité, présences, coordination technique et logistique..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#b8aaa0]">
                    Avancement du collectif
                  </label>
                  <textarea
                    rows={4}
                    value={progressSummary}
                    onChange={(e) => setProgressSummary(e.target.value)}
                    placeholder="Objectifs atteints, défis et perspectives pour la suite..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-sm text-[#1f1916] dark:text-[#f7f2ec]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => reportFileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-dashed border-[#c9bba9] dark:border-[#3a302a] text-xs font-semibold text-[#3f342e] dark:text-[#d7ccc3]"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{reportFile ? 'Changer la pièce jointe' : 'Joindre un document (PDF/image)'}</span>
                  </button>
                  {reportFile && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#1b7f46] dark:text-[#4ade80]">
                      <Paperclip className="w-3.5 h-3.5" />
                      {reportFile.name}
                    </span>
                  )}
                  <input
                    ref={reportFileInputRef}
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingReport}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-xs font-bold disabled:opacity-60"
                >
                  {submittingReport ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>Soumettre au Promoteur</span>
                </button>
              </div>
            </form>
          )}

          {reports.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#f3ede4] dark:bg-[#171412] text-center space-y-2">
              <FileText className="w-8 h-8 mx-auto text-[#8c7c70] dark:text-[#7a6b60]" />
              <p className="text-sm font-semibold text-[#3f342e] dark:text-[#d7ccc3]">
                Aucun rapport enregistré
              </p>
              <p className="text-xs text-[#6e5f56] dark:text-[#9c8d82]">
                Le Coordonnateur peut soumettre ici les bilans trimestriels et annuels destinés au Promoteur.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {reports.map((rep) => (
                <article
                  key={rep.id}
                  className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#f3ede4] dark:bg-[#221d1a] text-[11px] font-bold uppercase tracking-wider text-[#c62828] dark:text-[#f2be22]">
                          {rep.periodType === 'annuel' ? 'Annuel' : 'Trimestriel'} · {rep.periodLabel} · {rep.year}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${
                            rep.status === 'reviewed'
                              ? 'bg-[#1b7f46]/10 text-[#1b7f46] dark:bg-[#4ade80]/15 dark:text-[#4ade80]'
                              : 'bg-[#f2be22]/20 text-[#8a6500] dark:bg-[#f2be22]/15 dark:text-[#f2be22]'
                          }`}
                        >
                          {rep.status === 'reviewed' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          {rep.status === 'reviewed' ? 'Examiné & Validé' : 'Soumis au Promoteur'}
                        </span>
                      </div>
                      <h4 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                        {rep.title}
                      </h4>
                      <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">
                        Rédigé par {rep.authorName} ({rep.authorRole})
                      </p>
                    </div>

                    {permissions.canWriteReports && (
                      confirmDelete?.kind === 'report' && confirmDelete.id === rep.id ? (
                        <div className="inline-flex items-center gap-2 text-xs">
                          <span className="text-[#c62828] dark:text-red-300 font-semibold">Supprimer ?</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteReport(rep.id)}
                            disabled={busyId === rep.id}
                            className="px-2.5 py-1 rounded bg-[#c62828] text-white font-bold"
                          >
                            Oui
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(null)}
                            className="px-2.5 py-1 rounded border border-[#d8ccc0] dark:border-[#302823]"
                          >
                            Non
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ kind: 'report', id: rep.id })}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#6e5f56] hover:text-[#c62828] dark:text-[#9c8d82]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Supprimer</span>
                        </button>
                      )
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-[#efe7dd] dark:border-[#241f1c]">
                    <div className="space-y-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
                        Événements
                      </p>
                      <p className="text-sm text-[#3f342e] dark:text-[#d7ccc3] whitespace-pre-line">
                        {rep.eventsSummary || 'Non renseigné.'}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
                        Organisation
                      </p>
                      <p className="text-sm text-[#3f342e] dark:text-[#d7ccc3] whitespace-pre-line">
                        {rep.organizationStatus || 'Non renseigné.'}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#9c8d82]">
                        Avancement
                      </p>
                      <p className="text-sm text-[#3f342e] dark:text-[#d7ccc3] whitespace-pre-line">
                        {rep.progressSummary || 'Non renseigné.'}
                      </p>
                    </div>
                  </div>

                  {rep.attachmentUrl && (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#6e5f56] dark:text-[#a8988d]">
                        <Paperclip className="w-3.5 h-3.5" />
                        {rep.attachmentFileName || 'Annexe'}
                        {rep.attachmentFileSize ? ` (${rep.attachmentFileSize})` : ''}
                      </span>
                      <a
                        href={rep.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#c62828] dark:text-[#f2be22] hover:underline"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Consulter
                      </a>
                      {rep.attachmentDownloadUrl && (
                        <a
                          href={rep.attachmentDownloadUrl}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#3f342e] dark:text-[#d7ccc3] hover:underline"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Télécharger
                        </a>
                      )}
                    </div>
                  )}

                  {rep.promoterFeedback && (
                    <div className="p-3.5 rounded-xl bg-[#f3ede4] dark:bg-[#1f1a17] text-xs space-y-1">
                      <p className="font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                        Avis du Promoteur{rep.reviewedBy ? ` · ${rep.reviewedBy}` : ''}
                        {rep.reviewedAt ? ` (${rep.reviewedAt})` : ''}
                      </p>
                      <p className="text-[#4d4038] dark:text-[#c7bab0] whitespace-pre-line">
                        {rep.promoterFeedback}
                      </p>
                    </div>
                  )}

                  {permissions.canReviewReports && (
                    <div className="pt-3 border-t border-[#efe7dd] dark:border-[#241f1c] flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={feedbackDrafts[rep.id] ?? rep.promoterFeedback ?? ''}
                        onChange={(e) =>
                          setFeedbackDrafts((prev) => ({ ...prev, [rep.id]: e.target.value }))
                        }
                        placeholder="Ajouter un commentaire ou une directive du Promoteur..."
                        className="flex-1 px-3.5 py-2 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-xs text-[#1f1916] dark:text-[#f7f2ec]"
                      />
                      <button
                        type="button"
                        disabled={busyId === rep.id}
                        onClick={() => handleReviewReport(rep)}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1b7f46] hover:bg-[#166638] text-white text-xs font-bold disabled:opacity-60"
                      >
                        {busyId === rep.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>{rep.status === 'reviewed' ? 'Mettre à jour la validation' : 'Valider le rapport'}</span>
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: Absence Reports to Review (Coordinator / Promoter / Admin) */}
      {activeTab === 'absences' && permissions.canReviewAbsences && (
        <section className="space-y-4">
          <div className="space-y-1">
            <h3 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
              Gestion des absences signalées
            </h3>
            <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">
              Consultez les justificatifs transmis par les Lévites et validez ou refusez chaque demande avec une note.
            </p>
          </div>

          {absences.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#f3ede4] dark:bg-[#171412] text-center space-y-2">
              <AlertCircle className="w-8 h-8 mx-auto text-[#8c7c70] dark:text-[#7a6b60]" />
              <p className="text-sm font-semibold text-[#3f342e] dark:text-[#d7ccc3]">
                Aucun signalement d’absence reçu
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {absences.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                          {item.memberName}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#f3ede4] dark:bg-[#221d1a] text-[#c62828] dark:text-[#f2be22] font-bold">
                          {item.memberRole}
                        </span>
                        {item.memberSection && (
                          <span className="text-[#6e5f56] dark:text-[#a8988d]">
                            {item.memberSection}
                          </span>
                        )}
                      </div>
                      <h4 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                        {item.activityTitle} — <span className="text-sm font-sans font-semibold text-[#6e5f56] dark:text-[#a8988d]">{item.absenceDate}</span>
                      </h4>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold ${
                        item.status === 'approved'
                          ? 'bg-[#1b7f46]/10 text-[#1b7f46] dark:bg-[#4ade80]/15 dark:text-[#4ade80]'
                          : item.status === 'rejected'
                            ? 'bg-[#c62828]/10 text-[#c62828] dark:bg-red-500/15 dark:text-red-300'
                            : 'bg-[#f2be22]/20 text-[#8a6500] dark:bg-[#f2be22]/15 dark:text-[#f2be22]'
                      }`}
                    >
                      {item.status === 'approved' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : item.status === 'rejected' ? (
                        <XCircle className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      {item.status === 'approved'
                        ? 'Justifiée'
                        : item.status === 'rejected'
                          ? 'Refusée'
                          : 'En attente'}
                    </span>
                  </div>

                  <p className="text-sm text-[#3f342e] dark:text-[#d7ccc3] whitespace-pre-line">
                    {item.reason}
                  </p>

                  {item.proofUrl && (
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="inline-flex items-center gap-1 text-[#6e5f56] dark:text-[#a8988d]">
                        <Paperclip className="w-3.5 h-3.5" />
                        {item.proofFileName || 'Justificatif'}
                        {item.proofFileSize ? ` (${item.proofFileSize})` : ''}
                      </span>
                      <a
                        href={item.proofUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-[#c62828] dark:text-[#f2be22] hover:underline"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Consulter
                      </a>
                      {item.proofDownloadUrl && (
                        <a
                          href={item.proofDownloadUrl}
                          className="inline-flex items-center gap-1 font-bold text-[#3f342e] dark:text-[#d7ccc3] hover:underline"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Télécharger
                        </a>
                      )}
                    </div>
                  )}

                  <div className="pt-3 border-t border-[#efe7dd] dark:border-[#241f1c] flex flex-col lg:flex-row gap-2.5">
                    <input
                      type="text"
                      value={absenceNoteDrafts[item.id] ?? item.coordinatorNote ?? ''}
                      onChange={(e) =>
                        setAbsenceNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Note de la Coordination (transmise au membre)..."
                      className="flex-1 px-3.5 py-2 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-xs text-[#1f1916] dark:text-[#f7f2ec]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleReviewAbsence(item, 'approved')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1b7f46] hover:bg-[#166638] text-white text-xs font-bold disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Justifier</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleReviewAbsence(item, 'rejected')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-xs font-bold disabled:opacity-60"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Refuser</span>
                      </button>

                      {confirmDelete?.kind === 'absence' && confirmDelete.id === item.id ? (
                        <div className="inline-flex items-center gap-1.5 text-xs">
                          <button
                            type="button"
                            onClick={() => handleDeleteAbsence(item.id)}
                            className="px-2.5 py-1.5 rounded bg-[#c62828] text-white font-bold"
                          >
                            Confirmer
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(null)}
                            className="px-2 py-1.5 rounded border border-[#d8ccc0] dark:border-[#302823]"
                          >
                            Non
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ kind: 'absence', id: item.id })}
                          className="p-2 rounded-lg border border-[#d8ccc0] dark:border-[#302823] text-[#6e5f56] hover:text-[#c62828]"
                          title="Supprimer définitivement"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: New Member Approval Queue (Coordinator / Admin) */}
      {activeTab === 'members' && permissions.canApproveMembers && (
        <section className="space-y-4">
          <div className="space-y-1">
            <h3 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
              Approbation des nouveaux membres
            </h3>
            <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">
              Aucun nouveau membre ne peut accéder à son compte Lévite tant que l’Administrateur ou le Coordonnateur n’a pas approuvé sa demande.
            </p>
          </div>

          {membersToReview.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#f3ede4] dark:bg-[#171412] text-center space-y-2">
              <Users className="w-8 h-8 mx-auto text-[#8c7c70] dark:text-[#7a6b60]" />
              <p className="text-sm font-semibold text-[#3f342e] dark:text-[#d7ccc3]">
                Aucun membre enregistré pour le moment
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {membersToReview
                .slice()
                .sort((a, b) => {
                  const order = { pending: 0, rejected: 1, approved: 2 };
                  return order[a.approvalStatus] - order[b.approvalStatus];
                })
                .map((m) => (
                  <article
                    key={m.id}
                    className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                            {m.name}
                          </h4>
                          <span className="px-2 py-0.5 rounded bg-[#f3ede4] dark:bg-[#221d1a] text-xs font-bold text-[#c62828] dark:text-[#f2be22]">
                            {m.role}
                          </span>
                        </div>
                        <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">
                          {m.email}
                          {m.pupitre ? ` · ${m.pupitre}` : ''}
                          {m.phone ? ` · ${m.phone}` : ''}
                        </p>
                        {m.registrationDate && (
                          <p className="text-[11px] text-[#8c7c70] dark:text-[#8f8075]">
                            Demande du {m.registrationDate}
                          </p>
                        )}
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold ${
                          m.approvalStatus === 'approved'
                            ? 'bg-[#1b7f46]/10 text-[#1b7f46] dark:bg-[#4ade80]/15 dark:text-[#4ade80]'
                            : m.approvalStatus === 'rejected'
                              ? 'bg-[#c62828]/10 text-[#c62828] dark:bg-red-500/15 dark:text-red-300'
                              : 'bg-[#f2be22]/20 text-[#8a6500] dark:bg-[#f2be22]/15 dark:text-[#f2be22]'
                        }`}
                      >
                        {m.approvalStatus === 'approved' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : m.approvalStatus === 'rejected' ? (
                          <XCircle className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        {m.approvalStatus === 'approved'
                          ? 'Approuvé'
                          : m.approvalStatus === 'rejected'
                            ? 'Refusé'
                            : 'En attente'}
                      </span>
                    </div>

                    {m.rejectionReason && m.approvalStatus === 'rejected' && (
                      <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">
                        Motif du refus : {m.rejectionReason}
                      </p>
                    )}

                    {m.approvalStatus !== 'approved' && (
                      <div className="pt-3 border-t border-[#efe7dd] dark:border-[#241f1c] flex flex-col sm:flex-row gap-2.5">
                        <input
                          type="text"
                          value={rejectionDrafts[m.id] || ''}
                          onChange={(e) =>
                            setRejectionDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))
                          }
                          placeholder="Motif éventuel en cas de refus..."
                          className="flex-1 px-3.5 py-2 rounded-lg bg-[#faf7f2] dark:bg-[#100e0d] border border-[#ddd2c6] dark:border-[#302823] text-xs text-[#1f1916] dark:text-[#f7f2ec]"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === `mem_${m.id}`}
                            onClick={() => handleUpdateMemberApproval(m, 'approved')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1b7f46] hover:bg-[#166638] text-white text-xs font-bold disabled:opacity-60"
                          >
                            {busyId === `mem_${m.id}` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <UserCheck className="w-3.5 h-3.5" />
                            )}
                            <span>Approuver</span>
                          </button>
                          {m.approvalStatus !== 'rejected' && (
                            <button
                              type="button"
                              disabled={busyId === `mem_${m.id}`}
                              onClick={() => handleUpdateMemberApproval(m, 'rejected')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-xs font-bold disabled:opacity-60"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Refuser</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

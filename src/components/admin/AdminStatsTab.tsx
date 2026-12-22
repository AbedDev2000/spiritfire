import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Clock,
  Headphones,
  Loader2,
  RefreshCw,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { api, type AdminAnalyticsPayload, type RankedTrackStat } from '../../lib/api';
import { resolveImageUrl } from '../../lib/mediaAssets';

type VisitPeriod = 'daily' | 'monthly' | 'yearly';
type TrackPeriod = 'last3Months' | 'last6Months' | 'thisYear';

const PAGE_LABELS: Record<string, string> = {
  home: 'Accueil',
  music: 'Musique',
  gallery: 'Galerie',
  blog: 'Actualités',
  agenda: 'Agenda',
  about: 'À propos',
  levites: 'Vision Lévites',
  shop: 'Boutique',
  member: 'Espace Lévites',
  admin: 'Administration',
};

export const AdminStatsTab: React.FC = () => {
  const [data, setData] = useState<AdminAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [visitPeriod, setVisitPeriod] = useState<VisitPeriod>('daily');
  const [trackPeriod, setTrackPeriod] = useState<TrackPeriod>('last3Months');

  const loadAnalytics = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await api.admin.fetchAnalytics();
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de charger les statistiques.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  if (loading && !data) {
    return (
      <div className="py-16 flex flex-col items-center gap-3 text-[#6e5f56] dark:text-[#a8988d]">
        <Loader2 className="w-6 h-6 animate-spin text-[#c62828] dark:text-[#f2be22]" />
        <p className="text-sm">Calcul des statistiques en cours...</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="p-8 rounded-2xl bg-[#f3ede4] dark:bg-[#171412] text-center space-y-3">
        <p className="text-sm text-[#c62828] dark:text-[#ff7b76] font-semibold">{error}</p>
        <button
          onClick={loadAnalytics}
          className="px-4 py-2 rounded-lg bg-[#c62828] text-white text-xs font-bold"
        >
          Réessayer
        </button>
      </div>
    );
  }

  if (!data) return null;

  const series =
    visitPeriod === 'daily'
      ? data.visits.dailySeries.map((d) => ({ key: d.date, label: d.label, count: d.count }))
      : visitPeriod === 'monthly'
        ? data.visits.monthlySeries.map((m) => ({ key: m.month, label: m.label, count: m.count }))
        : data.visits.yearlySeries.map((y) => ({ key: y.year, label: y.year, count: y.count }));

  const maxVisit = Math.max(1, ...series.map((s) => s.count));

  const rankedTracks: RankedTrackStat[] = data.topTracks[trackPeriod];
  const maxPlays = Math.max(1, ...rankedTracks.map((t) => t.plays));

  return (
    <div className="space-y-10">
      {/* Header + Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
            <span>Statistiques de visites & écoutes</span>
          </h2>
          <p className="text-xs text-[#6e5f56] dark:text-[#a8988d] mt-1">
            Suivi journalier, mensuel et annuel des visites, ainsi que le classement des titres les plus écoutés.
          </p>
        </div>
        <button
          onClick={loadAnalytics}
          disabled={loading}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#d8ccc0] dark:border-[#302823] text-xs font-semibold hover:bg-[#f0e8dd] dark:hover:bg-[#1f1a17] disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Actualiser</span>
        </button>
      </div>

      {/* Visits KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c]">
          <p className="text-xs font-semibold text-[#6e5f56] dark:text-[#a8988d]">Aujourd’hui (journalier)</p>
          <p className="font-headline text-3xl font-bold text-[#c62828] dark:text-[#f2be22] mt-1">
            {data.visits.today}
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c]">
          <p className="text-xs font-semibold text-[#6e5f56] dark:text-[#a8988d]">Ce mois (mensuel)</p>
          <p className="font-headline text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec] mt-1">
            {data.visits.thisMonth}
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c]">
          <p className="text-xs font-semibold text-[#6e5f56] dark:text-[#a8988d]">Année {data.currentYear} (annuel)</p>
          <p className="font-headline text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec] mt-1">
            {data.visits.thisYear}
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-[#f3ede4] dark:bg-[#1e1916]">
          <p className="text-xs font-semibold text-[#6e5f56] dark:text-[#a8988d]">Total des visites</p>
          <p className="font-headline text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec] mt-1">
            {data.visits.total}
          </p>
        </div>
      </div>

      {/* Visits Chart */}
      <section className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
            <TrendingUp className="w-4.5 h-4.5 text-[#c62828] dark:text-[#f2be22]" />
            <span>Évolution des visites</span>
          </h3>
          <div className="inline-flex rounded-lg bg-[#f3ede4] dark:bg-[#110f0e] p-1 gap-1 self-start">
            {[
              { id: 'daily', label: 'Journalier (14j)' },
              { id: 'monthly', label: 'Mensuel (12m)' },
              { id: 'yearly', label: 'Annuel' },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => setVisitPeriod(p.id as VisitPeriod)}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                  visitPeriod === p.id
                    ? 'bg-[#c62828] text-white'
                    : 'text-[#5c4f47] dark:text-[#b8aaa0] hover:text-[#1f1916] dark:hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="min-w-[520px] flex items-end justify-between gap-2 h-52 pt-6 border-b border-[#e8dfd4] dark:border-[#2a2420]">
            {series.map((item) => {
              const heightPct = item.count > 0 ? Math.max(8, Math.round((item.count / maxVisit) * 100)) : 2;
              return (
                <div key={item.key} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5 group">
                  <span className="text-[11px] font-bold tabular-nums text-[#4f433b] dark:text-[#cfc3b8]">
                    {item.count}
                  </span>
                  <div
                    className={`w-full max-w-[34px] rounded-t-md transition-all ${
                      item.count > 0
                        ? 'bg-[#c62828] dark:bg-[#f2be22]'
                        : 'bg-[#e6ddd2] dark:bg-[#2a2420]'
                    }`}
                    style={{ height: `${heightPct}%` }}
                    title={`${item.label} : ${item.count} visite(s)`}
                  />
                  <span className="text-[10px] text-[#6e5f56] dark:text-[#9c8d82] whitespace-nowrap pb-1">
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Top Tracks Ranking (3M / 6M / Year) */}
      <section className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
              <Trophy className="w-4.5 h-4.5 text-[#c62828] dark:text-[#f2be22]" />
              <span>Classement des titres les plus écoutés</span>
            </h3>
            <p className="text-xs text-[#6e5f56] dark:text-[#a8988d] mt-0.5">
              Basé sur les lectures enregistrées dans le lecteur officiel.
            </p>
          </div>
          <div className="inline-flex rounded-lg bg-[#f3ede4] dark:bg-[#110f0e] p-1 gap-1 self-start">
            {[
              { id: 'last3Months', label: '3 derniers mois' },
              { id: 'last6Months', label: '6 derniers mois' },
              { id: 'thisYear', label: `Année ${data.currentYear}` },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => setTrackPeriod(p.id as TrackPeriod)}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                  trackPeriod === p.id
                    ? 'bg-[#c62828] text-white'
                    : 'text-[#5c4f47] dark:text-[#b8aaa0] hover:text-[#1f1916] dark:hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {rankedTracks.length === 0 ? (
          <div className="py-10 px-4 rounded-xl bg-[#faf7f2] dark:bg-[#12100f] text-center space-y-2">
            <Headphones className="w-8 h-8 mx-auto text-[#c62828] dark:text-[#f2be22]" />
            <p className="text-sm font-semibold text-[#1f1916] dark:text-[#f7f2ec]">
              Aucune écoute enregistrée sur cette période
            </p>
            <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">
              Le classement se remplira automatiquement dès que les visiteurs écouteront des chants publiés.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#e8dfd4] dark:divide-[#241f1c]">
            {rankedTracks.map((track) => {
              const barPct = Math.max(6, Math.round((track.plays / maxPlays) * 100));
              const isTop3 = track.rank <= 3;
              return (
                <div key={track.trackId} className="py-4 flex items-center gap-4">
                  <div
                    className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center font-headline text-sm font-bold tabular-nums ${
                      track.rank === 1
                        ? 'bg-[#f2be22] text-[#151210]'
                        : isTop3
                          ? 'bg-[#c62828] text-white'
                          : 'bg-[#f3ede4] dark:bg-[#241f1c] text-[#4f433b] dark:text-[#d7ccc3]'
                    }`}
                  >
                    {track.rank}
                  </div>
                  <img
                    src={resolveImageUrl(track.coverImage, 'album')}
                    alt={track.title}
                    className="w-11 h-11 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-headline text-sm font-bold text-[#1f1916] dark:text-[#f7f2ec] truncate">
                        {track.title}
                      </p>
                      <span className="text-xs font-bold tabular-nums text-[#c62828] dark:text-[#f2be22] shrink-0">
                        {track.plays} {track.plays > 1 ? 'écoutes' : 'écoute'}
                      </span>
                    </div>
                    <p className="text-xs text-[#6e5f56] dark:text-[#a8988d] truncate">
                      {track.artist} · {track.album}
                    </p>
                    <div className="w-full h-1.5 rounded-full bg-[#efe7dc] dark:bg-[#241f1c] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#c62828] dark:bg-[#f2be22]"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Detailed Recent Visits Log */}
      <section className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-4">
        <h3 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
          <Clock className="w-4.5 h-4.5 text-[#c62828] dark:text-[#f2be22]" />
          <span>Détail des dernières visites</span>
        </h3>
        {data.visits.recentVisits.length === 0 ? (
          <p className="text-sm text-[#6e5f56] dark:text-[#a8988d]">
            Aucune visite enregistrée pour le moment.
          </p>
        ) : (
          <div className="divide-y divide-[#e8dfd4] dark:divide-[#241f1c]">
            {data.visits.recentVisits.map((v) => {
              const dt = new Date(v.visitedAt);
              return (
                <div key={v.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                  <span className="font-semibold text-[#1f1916] dark:text-[#f7f2ec]">
                    {PAGE_LABELS[v.path] || v.path}
                  </span>
                  <span className="text-xs text-[#6e5f56] dark:text-[#a8988d] tabular-nums">
                    {dt.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })} ·{' '}
                    {dt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

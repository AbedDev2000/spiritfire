import React from 'react';
import type { CommunityMember, TeamMember } from '../types';
import { getInitials, LOCAL_ASSETS, resolveImageUrl } from '../lib/mediaAssets';

interface AboutTeamViewProps {
  teamMembers: TeamMember[];
  communityMembers: CommunityMember[];
  onJoinClick: () => void;
}

export const AboutTeamView: React.FC<AboutTeamViewProps> = ({
  teamMembers,
  communityMembers,
  onJoinClick,
}) => {
  const approvedCommunity = communityMembers.filter((m) => m.approvalStatus === 'approved');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-16">
      <header className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
        <div className="space-y-4">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c62828] dark:text-[#f2be22]">
            À propos du Ministère
          </p>
          <h1 className="font-headline text-3xl sm:text-4xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
            Une voix unie pour la louange et le réveil
          </h1>
          <p className="text-base text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
            Né d’une passion commune pour la présence de Dieu, Spirit Fire forme et rassemble des chantres, musiciens et techniciens engagés au service de l’Évangile.
          </p>
          <p className="text-base text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
            Chaque répétition, chaque concert et chaque veillée est une occasion d’élever le nom de Jésus dans l’unité, l’humilité et l’excellence artistique.
          </p>
          <button
            onClick={onJoinClick}
            className="inline-flex items-center px-6 py-3 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white font-bold text-sm transition-colors"
          >
            Découvrir l’appel des Lévites
          </button>
        </div>
        <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#1a1614]">
          <img
            src={LOCAL_ASSETS.rehearsal}
            alt="Répétition du ministère Spirit Fire"
            className="w-full h-full object-cover"
          />
        </div>
      </header>

      {/* Direction / Team */}
      {teamMembers.length > 0 && (
        <section className="space-y-6">
          <h2 className="font-headline text-2xl font-bold text-[#1f1916] dark:text-[#f7f2ec] border-b border-[#e8dfd4] dark:border-[#241f1c] pb-3">
            Équipe de Direction
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {teamMembers.map((member) => (
              <div
                key={member.id}
                className="p-5 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] flex items-start gap-4"
              >
                {member.image ? (
                  <img
                    src={resolveImageUrl(member.image, 'acoustic')}
                    alt={member.name}
                    className="w-14 h-14 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[#c62828]/12 dark:bg-[#f2be22]/15 text-[#c62828] dark:text-[#f2be22] font-headline font-bold flex items-center justify-center shrink-0">
                    {getInitials(member.name)}
                  </div>
                )}
                <div className="space-y-1">
                  <h3 className="font-headline text-base font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                    {member.name}
                  </h3>
                  <p className="text-xs font-semibold text-[#c62828] dark:text-[#f2be22]">
                    {member.role} · {member.category}
                  </p>
                  {member.bio && (
                    <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0]">{member.bio}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Community Directory */}
      <section className="space-y-6">
        <div className="flex items-end justify-between border-b border-[#e8dfd4] dark:border-[#241f1c] pb-3">
          <h2 className="font-headline text-2xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
            Membres & Lévites engagés
          </h2>
          <span className="text-sm text-[#6e5f56] dark:text-[#a8988d] tabular-nums">
            {approvedCommunity.length} membres
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {approvedCommunity.map((m) => (
            <div
              key={m.id}
              className="p-4 rounded-xl bg-[#f3ede4] dark:bg-[#171412] flex items-center gap-3"
            >
              <div className="w-11 h-11 rounded-full bg-[#c62828]/15 dark:bg-[#f2be22]/15 text-[#c62828] dark:text-[#f2be22] font-headline text-sm font-bold flex items-center justify-center shrink-0">
                {getInitials(m.name)}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[#1f1916] dark:text-[#f7f2ec] truncate">
                  {m.name}
                </p>
                <p className="text-xs text-[#6e5f56] dark:text-[#a8988d] truncate">
                  {m.role}{m.pupitre ? ` · ${m.pupitre}` : ''}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

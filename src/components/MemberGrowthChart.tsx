import React, { useState, useMemo } from 'react';
import { CommunityMember } from '../types';
import {
  TrendingUp,
  Users,
  UserPlus,
  UserCheck,
  Hourglass,
  Calendar,
  Filter,
  BarChart3,
  LineChart,
  ChevronRight,
  Info,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

interface MemberGrowthChartProps {
  members: CommunityMember[];
  onSelectMemberTab?: () => void;
  onApproveMember?: (id: string, adminName?: string) => void;
}

const MONTH_LABELS = [
  { key: 0, short: 'Jan', full: 'Janvier' },
  { key: 1, short: 'Fév', full: 'Février' },
  { key: 2, short: 'Mar', full: 'Mars' },
  { key: 3, short: 'Avr', full: 'Avril' },
  { key: 4, short: 'Mai', full: 'Mai' },
  { key: 5, short: 'Juin', full: 'Juin' },
  { key: 6, short: 'Juil', full: 'Juillet' },
  { key: 7, short: 'Aoû', full: 'Août' },
  { key: 8, short: 'Sep', full: 'Septembre' },
  { key: 9, short: 'Oct', full: 'Octobre' },
  { key: 10, short: 'Nov', full: 'Novembre' },
  { key: 11, short: 'Déc', full: 'Décembre' },
];

export const MemberGrowthChart: React.FC<MemberGrowthChartProps> = ({
  members,
  onSelectMemberTab,
  onApproveMember,
}) => {
  // Available years detected from members
  const availableYears = useMemo(() => {
    const yearsSet = new Set<number>();
    members.forEach((m) => {
      if (m.registrationDate) {
        const year = parseInt(m.registrationDate.substring(0, 4), 10);
        if (!isNaN(year) && year > 2000 && year < 2100) {
          yearsSet.add(year);
        }
      }
    });
    // Ensure current year is included
    const currentYear = new Date().getFullYear();
    yearsSet.add(currentYear);
    return Array.from(yearsSet).sort((a, b) => b - a);
  }, [members]);

  const [selectedYear, setSelectedYear] = useState<number>(() => {
    return availableYears[0] || new Date().getFullYear();
  });

  const [viewMode, setViewMode] = useState<'bars' | 'cumulative'>('bars');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');
  const [hoveredMonthIndex, setHoveredMonthIndex] = useState<number | null>(null);
  const [pinnedMonthIndex, setPinnedMonthIndex] = useState<number | null>(null);

  // Departments available in dataset
  const departments = useMemo(() => {
    const set = new Set<string>();
    members.forEach((m) => {
      if (m.department) set.add(m.department);
    });
    return Array.from(set).sort();
  }, [members]);

  // Filtered members based on department
  const filteredMembers = useMemo(() => {
    if (selectedDepartment === 'all') return members;
    return members.filter((m) => m.department === selectedDepartment);
  }, [members, selectedDepartment]);

  // Monthly aggregated data for the selected year
  const monthlyStats = useMemo(() => {
    // 12 months array
    const months = Array.from({ length: 12 }, (_, i) => ({
      monthIndex: i,
      monthName: MONTH_LABELS[i].full,
      monthShort: MONTH_LABELS[i].short,
      newTotal: 0,
      newApproved: 0,
      newPending: 0,
      newRejected: 0,
      cumulativeTotal: 0,
      membersList: [] as CommunityMember[],
    }));

    // Prior members who registered BEFORE the selected year
    const priorMembers = filteredMembers.filter((m) => {
      if (!m.registrationDate) return false;
      const yr = parseInt(m.registrationDate.substring(0, 4), 10);
      return !isNaN(yr) && yr < selectedYear;
    });

    let runningTotal = priorMembers.length;

    // Fill each month's registrations
    filteredMembers.forEach((m) => {
      if (!m.registrationDate) return;
      const parts = m.registrationDate.split('-');
      const yr = parseInt(parts[0], 10);
      const mo = parseInt(parts[1], 10) - 1; // 0-indexed

      if (yr === selectedYear && mo >= 0 && mo < 12) {
        months[mo].newTotal += 1;
        months[mo].membersList.push(m);
        if (m.approvalStatus === 'approved') {
          months[mo].newApproved += 1;
        } else if (m.approvalStatus === 'pending') {
          months[mo].newPending += 1;
        } else {
          months[mo].newRejected += 1;
        }
      }
    });

    // Compute cumulative curve
    months.forEach((m) => {
      runningTotal += m.newTotal;
      m.cumulativeTotal = runningTotal;
    });

    return {
      months,
      priorCount: priorMembers.length,
      finalCumulative: runningTotal,
    };
  }, [filteredMembers, selectedYear]);

  // Overall KPIs for the selected year
  const yearKPIs = useMemo(() => {
    const totalNew = monthlyStats.months.reduce((acc, m) => acc + m.newTotal, 0);
    const totalApproved = monthlyStats.months.reduce((acc, m) => acc + m.newApproved, 0);
    const totalPending = monthlyStats.months.reduce((acc, m) => acc + m.newPending, 0);

    // Peak month
    let peakMonth = monthlyStats.months[0];
    monthlyStats.months.forEach((m) => {
      if (m.newTotal > peakMonth.newTotal) {
        peakMonth = m;
      }
    });

    // Average per active month (months with >= 1 registration)
    const activeMonths = monthlyStats.months.filter((m) => m.newTotal > 0).length;
    const avgPerMonth = activeMonths > 0 ? (totalNew / activeMonths).toFixed(1) : '0';

    // Approval rate
    const approvalRate = totalNew > 0 ? Math.round((totalApproved / totalNew) * 100) : 100;

    return {
      totalNew,
      totalApproved,
      totalPending,
      peakMonth,
      avgPerMonth,
      approvalRate,
      baselineTotal: monthlyStats.priorCount,
      endYearTotal: monthlyStats.finalCumulative,
    };
  }, [monthlyStats]);

  // SVG dimensions & scales
  const chartHeight = 220;
  const chartWidth = 720;
  const paddingLeft = 46;
  const paddingRight = 24;
  const paddingTop = 26;
  const paddingBottom = 34;

  const innerWidth = chartWidth - paddingLeft - paddingRight;
  const innerHeight = chartHeight - paddingTop - paddingBottom;

  // Max value calculation for scales
  const maxBarValue = Math.max(
    ...monthlyStats.months.map((m) => m.newTotal),
    4 // minimum scale headroom
  );

  const maxCumulativeValue = Math.max(
    monthlyStats.finalCumulative,
    monthlyStats.priorCount + 4,
    10
  );

  const effectiveMax = viewMode === 'bars' ? maxBarValue : maxCumulativeValue;
  const minScaleValue = viewMode === 'bars' ? 0 : Math.max(0, monthlyStats.priorCount - 2);

  // Helper coordinate functions
  const getXForMonth = (index: number) => {
    return paddingLeft + (index + 0.5) * (innerWidth / 12);
  };

  const getYForValue = (val: number) => {
    if (viewMode === 'bars') {
      const ratio = val / (effectiveMax || 1);
      return paddingTop + innerHeight - ratio * innerHeight;
    } else {
      const range = (effectiveMax - minScaleValue) || 1;
      const ratio = (val - minScaleValue) / range;
      return paddingTop + innerHeight - ratio * innerHeight;
    }
  };

  // Generate SVG path for cumulative curve
  const cumulativePath = useMemo(() => {
    if (monthlyStats.months.length === 0) return '';
    const points = monthlyStats.months.map((m, idx) => ({
      x: getXForMonth(idx),
      y: getYForValue(m.cumulativeTotal),
    }));

    if (points.length < 2) return '';

    // Smooth Bezier line
    let path = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i === 0 ? 0 : i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
    }

    return path;
  }, [monthlyStats, viewMode, effectiveMax, minScaleValue]);

  // Area under the cumulative curve for gradient fill
  const cumulativeAreaPath = useMemo(() => {
    if (!cumulativePath) return '';
    const firstX = getXForMonth(0);
    const lastX = getXForMonth(11);
    const bottomY = paddingTop + innerHeight;
    return `${cumulativePath} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`;
  }, [cumulativePath]);

  // Active month to display details for
  const activeMonthIndex = pinnedMonthIndex !== null ? pinnedMonthIndex : hoveredMonthIndex;
  const activeMonthData = activeMonthIndex !== null ? monthlyStats.months[activeMonthIndex] : null;

  return (
    <div className="rounded-3xl bg-[#1b1c1c] border border-[#353535] p-5 sm:p-7 shadow-xl space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#2d2d2d]">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#d32f2f]/30 to-[#fabd00]/30 border border-[#fabd00]/40 flex items-center justify-center text-[#fabd00] shadow-sm">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white font-headline flex items-center gap-2">
                <span>Croissance des Membres par Mois</span>
                <span className="text-xs px-2 py-0.5 rounded-md bg-[#2a2a2a] text-[#fabd00] font-mono font-bold">
                  {selectedYear}
                </span>
              </h3>
              <p className="text-xs text-[#ab8985]">
                Évolution mensuelle des inscriptions, approbations et dynamique d'adhésion de la communauté Spirit Fire.
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls: Year, Mode, Department */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* View Mode Toggle */}
          <div className="flex items-center rounded-xl bg-[#242424] p-1 border border-[#383838]">
            <button
              onClick={() => setViewMode('bars')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                viewMode === 'bars'
                  ? 'bg-gradient-to-r from-[#fabd00] to-[#fd6c00] text-black shadow-md'
                  : 'text-[#ab8985] hover:text-white'
              }`}
              title="Afficher les nouveaux inscrits mois par mois"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Nouveaux / mois</span>
            </button>
            <button
              onClick={() => setViewMode('cumulative')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                viewMode === 'cumulative'
                  ? 'bg-gradient-to-r from-[#fabd00] to-[#fd6c00] text-black shadow-md'
                  : 'text-[#ab8985] hover:text-white'
              }`}
              title="Afficher la courbe de croissance cumulée"
            >
              <LineChart className="w-3.5 h-3.5" />
              <span>Croissance cumulée</span>
            </button>
          </div>

          {/* Department Filter */}
          <div className="relative">
            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="appearance-none px-3.5 py-1.5 pr-8 rounded-xl bg-[#242424] hover:bg-[#2a2a2a] text-white text-xs font-medium border border-[#383838] focus:border-[#fabd00] focus:outline-none transition-all cursor-pointer"
            >
              <option value="all">Tous les départements</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
            <Filter className="w-3 h-3 text-[#ab8985] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Year Selector */}
          <div className="flex items-center rounded-xl bg-[#242424] p-1 border border-[#383838]">
            {availableYears.map((yr) => (
              <button
                key={yr}
                onClick={() => {
                  setSelectedYear(yr);
                  setPinnedMonthIndex(null);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                  selectedYear === yr
                    ? 'bg-[#fabd00] text-black'
                    : 'text-[#ab8985] hover:text-white'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Highlights Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-[#202020] border border-[#333333] space-y-1">
          <div className="flex items-center justify-between text-[#ab8985] text-[11px]">
            <span>Adhésions {selectedYear}</span>
            <UserPlus className="w-3.5 h-3.5 text-[#fabd00]" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl sm:text-2xl font-bold text-white font-headline">
              +{yearKPIs.totalNew}
            </span>
            <span className="text-[10px] text-[#ab8985]">Lévites</span>
          </div>
          <div className="text-[10px] text-emerald-400 font-medium">
            {yearKPIs.totalApproved} validés • {yearKPIs.totalPending} en attente
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#202020] border border-[#333333] space-y-1">
          <div className="flex items-center justify-between text-[#ab8985] text-[11px]">
            <span>Mois Record</span>
            <Sparkles className="w-3.5 h-3.5 text-[#ffb3ac]" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl sm:text-2xl font-bold text-[#fabd00] font-headline">
              {yearKPIs.peakMonth.newTotal > 0 ? yearKPIs.peakMonth.monthShort : '—'}
            </span>
            {yearKPIs.peakMonth.newTotal > 0 && (
              <span className="text-[10px] text-[#fabd00] font-bold">
                +{yearKPIs.peakMonth.newTotal} inscrits
              </span>
            )}
          </div>
          <div className="text-[10px] text-[#ab8985]">
            {yearKPIs.peakMonth.newTotal > 0 ? `${yearKPIs.peakMonth.monthName} en tête` : 'Aucune adhésion'}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#202020] border border-[#333333] space-y-1">
          <div className="flex items-center justify-between text-[#ab8985] text-[11px]">
            <span>Moyenne Mensuelle</span>
            <Calendar className="w-3.5 h-3.5 text-[#ffb692]" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl sm:text-2xl font-bold text-white font-headline">
              {yearKPIs.avgPerMonth}
            </span>
            <span className="text-[10px] text-[#ab8985]">membres/mois</span>
          </div>
          <div className="text-[10px] text-[#ab8985]">Rythme de recrutement</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#202020] border border-[#333333] space-y-1">
          <div className="flex items-center justify-between text-[#ab8985] text-[11px]">
            <span>Taille Communauté</span>
            <Users className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl sm:text-2xl font-bold text-emerald-400 font-headline">
              {yearKPIs.endYearTotal}
            </span>
            <span className="text-[10px] text-[#ab8985]">effectif total</span>
          </div>
          <div className="text-[10px] text-emerald-400/90 font-medium">
            Taux validation: {yearKPIs.approvalRate}%
          </div>
        </div>
      </div>

      {/* Main Interactive Chart Canvas */}
      <div className="relative rounded-2xl bg-[#171818] border border-[#2f2f2f] p-4 overflow-hidden">
        {/* Legend */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2 px-2 text-xs">
          <div className="flex items-center gap-4 text-[11px] text-[#ab8985]">
            {viewMode === 'bars' ? (
              <>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded bg-emerald-500 shadow-sm" />
                  <span className="text-[#e4beba]">Membres validés / approuvés</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded bg-[#fabd00] shadow-sm" />
                  <span className="text-[#e4beba]">Inscriptions en attente</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-0.5 bg-[#fabd00]" />
                  <span className="text-[#e4beba]">Courbe de progression cumulée</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#fabd00] ring-2 ring-[#fabd00]/30" />
                  <span className="text-[#e4beba]">Total Lévites à la fin du mois</span>
                </div>
              </>
            )}
          </div>
          <span className="text-[10px] text-[#7d6b68] italic">
            Survolez ou cliquez sur un mois pour inspecter les inscriptions
          </span>
        </div>

        {/* SVG Container */}
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full h-auto min-w-[620px] select-none"
            onMouseLeave={() => setHoveredMonthIndex(null)}
          >
            <defs>
              {/* Gradient for Cumulative Area */}
              <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fabd00" stopOpacity="0.32" />
                <stop offset="60%" stopColor="#d32f2f" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#171818" stopOpacity="0.0" />
              </linearGradient>

              {/* Gradient for Approved Bars */}
              <linearGradient id="approvedBarGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>

              {/* Gradient for Pending Bars */}
              <linearGradient id="pendingBarGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fde047" />
                <stop offset="100%" stopColor="#d97706" />
              </linearGradient>

              {/* Subtle bar glow filter */}
              <filter id="barGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#fabd00" floodOpacity="0.35" />
              </filter>
            </defs>

            {/* Horizontal Grid Lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => {
              const y = paddingTop + innerHeight * (1 - pct);
              const val =
                viewMode === 'bars'
                  ? Math.round(effectiveMax * pct)
                  : Math.round(minScaleValue + (effectiveMax - minScaleValue) * pct);
              return (
                <g key={i}>
                  <line
                    x1={paddingLeft}
                    y1={y}
                    x2={chartWidth - paddingRight}
                    y2={y}
                    stroke="#2a2a2a"
                    strokeDasharray={pct === 0 ? 'none' : '3 3'}
                    strokeWidth={pct === 0 ? '1.5' : '1'}
                  />
                  <text
                    x={paddingLeft - 8}
                    y={y + 3}
                    fill="#7d6b68"
                    fontSize="10"
                    textAnchor="end"
                    fontFamily="monospace"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Vertical Month Column Guides & X-Labels */}
            {monthlyStats.months.map((m, idx) => {
              const x = getXForMonth(idx);
              const isHovered = hoveredMonthIndex === idx;
              const isPinned = pinnedMonthIndex === idx;
              const isSelected = isHovered || isPinned;

              return (
                <g key={idx}>
                  {/* Vertical Guide when active */}
                  {isSelected && (
                    <line
                      x1={x}
                      y1={paddingTop}
                      x2={x}
                      y2={paddingTop + innerHeight}
                      stroke="#fabd00"
                      strokeWidth="1.5"
                      strokeDasharray="2 2"
                      opacity="0.8"
                    />
                  )}

                  {/* Month Label */}
                  <text
                    x={x}
                    y={chartHeight - 12}
                    fill={isSelected ? '#fabd00' : '#a89895'}
                    fontSize={isSelected ? '12' : '11'}
                    fontWeight={isSelected ? 'bold' : 'normal'}
                    textAnchor="middle"
                    className="cursor-pointer transition-all"
                    onClick={() => setPinnedMonthIndex(pinnedMonthIndex === idx ? null : idx)}
                  >
                    {m.monthShort}
                  </text>
                </g>
              );
            })}

            {/* CUMULATIVE MODE: AREA + LINE */}
            {viewMode === 'cumulative' && (
              <>
                {cumulativeAreaPath && (
                  <path d={cumulativeAreaPath} fill="url(#areaGradient)" />
                )}
                {cumulativePath && (
                  <path
                    d={cumulativePath}
                    fill="none"
                    stroke="#fabd00"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {/* Dots along cumulative line */}
                {monthlyStats.months.map((m, idx) => {
                  const cx = getXForMonth(idx);
                  const cy = getYForValue(m.cumulativeTotal);
                  const isSelected = hoveredMonthIndex === idx || pinnedMonthIndex === idx;

                  return (
                    <g key={`dot-${idx}`}>
                      {/* Pulse ring when selected */}
                      {isSelected && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r="9"
                          fill="none"
                          stroke="#fabd00"
                          strokeWidth="2"
                          opacity="0.6"
                          className="animate-ping"
                        />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isSelected ? '6' : '4'}
                        fill={isSelected ? '#fabd00' : '#1b1c1c'}
                        stroke="#fabd00"
                        strokeWidth={isSelected ? '2.5' : '2'}
                        className="transition-all cursor-pointer"
                        onMouseEnter={() => setHoveredMonthIndex(idx)}
                        onClick={() => setPinnedMonthIndex(pinnedMonthIndex === idx ? null : idx)}
                      />
                      {/* Small badge with value */}
                      {(m.newTotal > 0 || isSelected) && (
                        <text
                          x={cx}
                          y={cy - 10}
                          fill="#ffffff"
                          fontSize="10"
                          fontWeight="bold"
                          textAnchor="middle"
                          className="pointer-events-none drop-shadow-md"
                        >
                          {m.cumulativeTotal}
                        </text>
                      )}
                    </g>
                  );
                })}
              </>
            )}

            {/* BARS MODE: MONTHLY STACKED BARS */}
            {viewMode === 'bars' && (
              <>
                {monthlyStats.months.map((m, idx) => {
                  const centerX = getXForMonth(idx);
                  const barWidth = 24;
                  const x = centerX - barWidth / 2;
                  const baseY = paddingTop + innerHeight;

                  const isSelected = hoveredMonthIndex === idx || pinnedMonthIndex === idx;

                  // Height calculations
                  const totalHeight = (m.newTotal / (effectiveMax || 1)) * innerHeight;
                  const approvedHeight = (m.newApproved / (effectiveMax || 1)) * innerHeight;
                  const pendingHeight = (m.newPending / (effectiveMax || 1)) * innerHeight;

                  const approvedY = baseY - approvedHeight;
                  const pendingY = approvedY - pendingHeight;

                  return (
                    <g
                      key={`bar-${idx}`}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredMonthIndex(idx)}
                      onClick={() => setPinnedMonthIndex(pinnedMonthIndex === idx ? null : idx)}
                    >
                      {/* Invisible hover hotspot */}
                      <rect
                        x={centerX - innerWidth / 24}
                        y={paddingTop}
                        width={innerWidth / 12}
                        height={innerHeight}
                        fill="transparent"
                      />

                      {/* Bar Placeholder if 0 */}
                      {m.newTotal === 0 && (
                        <rect
                          x={x + 4}
                          y={baseY - 2}
                          width={barWidth - 8}
                          height={2}
                          rx={1}
                          fill="#2a2a2a"
                        />
                      )}

                      {/* Approved portion */}
                      {m.newApproved > 0 && (
                        <rect
                          x={x}
                          y={approvedY}
                          width={barWidth}
                          height={approvedHeight}
                          rx={m.newPending > 0 ? 0 : 5}
                          fill="url(#approvedBarGradient)"
                          opacity={isSelected ? 1 : 0.9}
                          filter={isSelected ? 'url(#barGlow)' : undefined}
                          className="transition-all"
                        />
                      )}

                      {/* Pending portion (stacked on top) */}
                      {m.newPending > 0 && (
                        <rect
                          x={x}
                          y={pendingY}
                          width={barWidth}
                          height={pendingHeight}
                          rx={5}
                          fill="url(#pendingBarGradient)"
                          opacity={isSelected ? 1 : 0.9}
                          filter={isSelected ? 'url(#barGlow)' : undefined}
                          className="transition-all"
                        />
                      )}

                      {/* Value label on top of bar */}
                      {m.newTotal > 0 && (
                        <text
                          x={centerX}
                          y={pendingY - 6}
                          fill={isSelected ? '#fabd00' : '#ffffff'}
                          fontSize={isSelected ? '11' : '10'}
                          fontWeight="bold"
                          textAnchor="middle"
                          className="pointer-events-none drop-shadow"
                        >
                          +{m.newTotal}
                        </text>
                      )}
                    </g>
                  );
                })}
              </>
            )}
          </svg>
        </div>

        {/* Hover / Pinned Floating Info Card */}
        {activeMonthData && (
          <div className="mt-4 p-4 rounded-2xl bg-[#202020] border border-[#fabd00]/30 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 animate-in fade-in duration-150">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#fabd00]/20 to-[#d32f2f]/20 border border-[#fabd00]/40 flex flex-col items-center justify-center text-[#fabd00] flex-shrink-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#ab8985]">
                  {activeMonthData.monthShort}
                </span>
                <span className="text-base font-black text-white font-headline">
                  {selectedYear}
                </span>
              </div>

              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-white text-sm font-headline">
                    Bilan de {activeMonthData.monthName} {selectedYear}
                  </h4>
                  {activeMonthData.newTotal > 0 ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold border border-emerald-500/30">
                      +{activeMonthData.newTotal} nouveau{activeMonthData.newTotal > 1 ? 'x' : ''}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-[#2a2a2a] text-[#8e8e8e] text-[10px]">
                      Aucune inscription
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#ab8985]">
                  Cumul total à fin {activeMonthData.monthName} :{' '}
                  <strong className="text-white font-semibold">{activeMonthData.cumulativeTotal} Lévites</strong>
                  {activeMonthData.newTotal > 0 && (
                    <span>
                      {' '}
                      • {activeMonthData.newApproved} validé{activeMonthData.newApproved > 1 ? 's' : ''}
                      {activeMonthData.newPending > 0 && `, ${activeMonthData.newPending} en attente`}
                    </span>
                  )}
                </p>
              </div>
            </div>

            {/* Avatars of members enrolled this month */}
            {activeMonthData.membersList.length > 0 ? (
              <div className="flex items-center gap-3">
                <div className="flex items-center -space-x-2 overflow-hidden py-1">
                  {activeMonthData.membersList.slice(0, 6).map((m) => (
                    <img
                      key={m.id}
                      src={m.avatar}
                      alt={m.name}
                      title={`${m.name} (${m.role} - ${m.department}) - ${m.approvalStatus === 'approved' ? 'Validé' : 'En attente'}`}
                      className={`inline-block w-8 h-8 rounded-full ring-2 ring-[#202020] object-cover ${
                        m.approvalStatus === 'pending'
                          ? 'border border-[#fabd00]'
                          : 'border border-emerald-400'
                      }`}
                    />
                  ))}
                  {activeMonthData.membersList.length > 6 && (
                    <div className="w-8 h-8 rounded-full bg-[#2a2a2a] ring-2 ring-[#202020] text-[10px] text-white font-bold flex items-center justify-center">
                      +{activeMonthData.membersList.length - 6}
                    </div>
                  )}
                </div>

                {onSelectMemberTab && (
                  <button
                    onClick={onSelectMemberTab}
                    className="px-3 py-1.5 rounded-xl bg-[#2a2a2a] hover:bg-[#333333] text-white text-xs font-semibold border border-[#404040] flex items-center gap-1 transition-all"
                  >
                    <span>Voir dans l'annuaire</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#fabd00]" />
                  </button>
                )}
              </div>
            ) : (
              <div className="text-xs text-[#7d6b68] italic flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5" />
                <span>Période calme (aucune adhésion enregistrée ce mois-ci)</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Expanded Breakdown Drawer for Active Month if clicked */}
      {pinnedMonthIndex !== null && activeMonthData && activeMonthData.membersList.length > 0 && (
        <div className="p-5 rounded-2xl bg-[#171818] border border-[#fabd00]/30 space-y-4 animate-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between border-b border-[#2d2d2d] pb-3">
            <div>
              <h4 className="font-bold text-white text-sm font-headline flex items-center gap-2">
                <span>Détail des adhésions de {activeMonthData.monthName} {selectedYear}</span>
                <span className="px-2 py-0.5 rounded-md bg-[#fabd00] text-black text-[10px] font-black">
                  {activeMonthData.membersList.length}
                </span>
              </h4>
              <p className="text-xs text-[#ab8985]">
                Fiches des Lévites inscrits au cours de ce mois.
              </p>
            </div>
            <button
              onClick={() => setPinnedMonthIndex(null)}
              className="px-2.5 py-1 rounded-lg bg-[#252525] text-xs text-[#ab8985] hover:text-white transition-all"
            >
              Fermer
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeMonthData.membersList.map((m) => (
              <div
                key={m.id}
                className="p-3 rounded-xl bg-[#202020] border border-[#353535] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={m.avatar}
                    alt={m.name}
                    className="w-10 h-10 rounded-xl object-cover border border-[#404040] flex-shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-white text-xs truncate">{m.name}</span>
                      {m.approvalStatus === 'approved' ? (
                        <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-400 text-[9px] font-bold">
                          Validé
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.2 rounded bg-[#fabd00]/20 text-[#fabd00] text-[9px] font-bold animate-pulse">
                          En attente
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#e4beba] truncate">
                      {m.role} • {m.pupitre || m.department}
                    </p>
                    <p className="text-[9px] text-[#ab8985]">Inscrit le {m.registrationDate}</p>
                  </div>
                </div>

                {m.approvalStatus === 'pending' && onApproveMember && (
                  <button
                    onClick={() => onApproveMember(m.id, 'Admin Spirit Fire')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-black text-xs font-bold transition-all flex items-center gap-1 flex-shrink-0"
                    title="Valider cette adhésion"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Valider
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

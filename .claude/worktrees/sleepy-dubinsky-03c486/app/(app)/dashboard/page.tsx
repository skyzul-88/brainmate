'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  TrendingUp, Phone, CheckCircle2, DollarSign,
  Plus, Calendar, BarChart2, ArrowRight, Lightbulb,
  Sparkles, Activity, UserPlus, RefreshCw, Trash2,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '@/app/context/AppContext';
import { db, type Activity as ActivityType, type Lead, logActivity } from '@/lib/db';
import AddLeadModal from '@/app/components/AddLeadModal';
import { getGreeting, getTodaysTip, formatCurrency, formatRelativeTime } from '@/lib/utils';

interface Stats {
  newToday: number;
  followUpsdue: number;
  convertedMonth: number;
  pipelineValue: number;
}

const ACTIVITY_META: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
  added:          { icon: UserPlus,    color: 'text-indigo-600',  bg: 'bg-indigo-100' },
  updated:        { icon: RefreshCw,   color: 'text-sky-600',     bg: 'bg-sky-100'    },
  status_changed: { icon: TrendingUp,  color: 'text-violet-600',  bg: 'bg-violet-100' },
  followup_done:  { icon: CheckCircle2,color: 'text-emerald-600', bg: 'bg-emerald-100'},
  deleted:        { icon: Trash2,      color: 'text-red-500',     bg: 'bg-red-100'    },
};

export default function DashboardPage() {
  const { user, template, businessName, showToast } = useApp();
  const [stats, setStats]           = useState<Stats>({ newToday: 0, followUpsdue: 0, convertedMonth: 0, pipelineValue: 0 });
  const [activities, setActivities] = useState<ActivityType[]>([]);
  const [recentLeads, setRecentLeads] = useState<Lead[]>([]);
  const [showModal, setShowModal]   = useState(false);
  const [loading, setLoading]       = useState(true);

  const todayStr   = new Date().toISOString().split('T')[0];
  const monthStart = new Date(); monthStart.setDate(1);

  const loadData = useCallback(async () => {
    const [allLeads, allActivities] = await Promise.all([
      db.leads.orderBy('createdAt').reverse().toArray(),
      db.activities.orderBy('createdAt').reverse().limit(20).toArray(),
    ]);

    const wonStatuses = template.statuses
      .filter(s => ['Won','Booked','Deal Closed','Policy Issued','Admission Confirmed','Event Done','Confirmed'].includes(s.label))
      .map(s => s.label);

    setStats({
      newToday:       allLeads.filter(l => l.createdAt.startsWith(todayStr)).length,
      followUpsdue:   allLeads.filter(l => l.followUpDate && l.followUpDate <= todayStr).length,
      convertedMonth: allLeads.filter(l => wonStatuses.includes(l.status) && l.updatedAt >= monthStart.toISOString()).length,
      pipelineValue:  allLeads.reduce((s, l) => s + (l.estimatedValue || 0), 0),
    });
    setActivities(allActivities);
    setRecentLeads(allLeads.slice(0, 8));
    setLoading(false);
  }, [template, todayStr]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleSaveLead = async (leadData: Omit<Lead, 'id' | 'createdAt' | 'updatedAt'>, addAnother?: boolean) => {
    const now = new Date().toISOString();
    const id  = await db.leads.add({ ...leadData, createdAt: now, updatedAt: now });
    await logActivity('added', `Added: ${leadData.name} – ${leadData.category}`, Number(id));
    showToast(`Lead added: ${leadData.name}`, 'success');
    if (!addAnother) setShowModal(false);
    await loadData();
  };

  const STAT_CARDS = [
    {
      label: 'New Leads Today',
      value: stats.newToday,
      icon: TrendingUp,
      iconBg: 'linear-gradient(135deg,#6366f1,#4f46e5)',
      border: 'border-indigo-100',
      text: 'text-indigo-600',
    },
    {
      label: 'Follow-ups Due',
      value: stats.followUpsdue,
      icon: Phone,
      iconBg: stats.followUpsdue > 0
        ? 'linear-gradient(135deg,#ef4444,#e11d48)'
        : 'linear-gradient(135deg,#94a3b8,#64748b)',
      border: stats.followUpsdue > 0 ? 'border-red-100' : 'border-slate-100',
      text: stats.followUpsdue > 0 ? 'text-red-600' : 'text-slate-500',
    },
    {
      label: 'Converted (Month)',
      value: stats.convertedMonth,
      icon: CheckCircle2,
      iconBg: 'linear-gradient(135deg,#10b981,#0d9488)',
      border: 'border-emerald-100',
      text: 'text-emerald-600',
    },
    {
      label: 'Pipeline Value',
      value: formatCurrency(stats.pipelineValue),
      icon: DollarSign,
      iconBg: 'linear-gradient(135deg,#f59e0b,#f97316)',
      border: 'border-amber-100',
      text: 'text-amber-600',
    },
  ];

  const QUICK_ACTIONS = [
    {
      label: 'Add Lead',
      icon: Plus,
      action: () => setShowModal(true),
      bg: 'linear-gradient(135deg,#6366f1,#7c3aed)',
      shadow: 'shadow-indigo-200',
    },
    {
      label: 'Follow-ups',
      icon: Calendar,
      href: '/followups',
      bg: 'linear-gradient(135deg,#f59e0b,#f97316)',
      shadow: 'shadow-amber-200',
    },
    {
      label: 'Analytics',
      icon: BarChart2,
      href: '/analytics',
      bg: 'linear-gradient(135deg,#10b981,#0d9488)',
      shadow: 'shadow-emerald-200',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50/80">

      {/* ── Header ── */}
      <div className="relative bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 px-5 lg:px-8 pt-10 lg:pt-10 pb-20 overflow-hidden">
        {/* Decorative blobs */}
        <div className="absolute top-0 right-0 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-8 left-10 w-56 h-56 bg-violet-500/10 rounded-full blur-3xl pointer-events-none" />
        {/* Dot grid */}
        <div
          className="absolute inset-0 opacity-[0.04] pointer-events-none"
          style={{ backgroundImage: 'radial-gradient(circle, #a5b4fc 1px, transparent 1px)', backgroundSize: '28px 28px' }}
        />

        <div className="relative z-10 max-w-5xl">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <Sparkles size={13} className="text-indigo-400" />
                <p className="text-indigo-300 text-xs font-medium tracking-wide">{getGreeting()}</p>
              </div>
              <h1 className="text-white font-bold text-2xl lg:text-3xl truncate leading-tight">
                {businessName || 'My Business'}
              </h1>
              <p className="text-slate-400 text-xs mt-1.5">
                {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              {user?.isDemo && (
                <span className="bg-amber-400/15 text-amber-300 border border-amber-400/25 text-xs font-bold px-2.5 py-1 rounded-lg tracking-wide">
                  DEMO
                </span>
              )}
              <Link
                href="/profile"
                className="w-10 h-10 bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl flex items-center justify-center text-white font-bold text-sm transition lg:hidden"
              >
                {user?.name?.[0]?.toUpperCase() || '?'}
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* ── Main content ── */}
      <div className="px-4 lg:px-8 -mt-12 pb-8 max-w-7xl mx-auto">

        {/* ── Stat Cards ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4 mb-6">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="skeleton h-32 rounded-2xl" />
              ))
            : STAT_CARDS.map(card => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.label}
                    className={`bg-white rounded-2xl p-4 lg:p-5 border ${card.border} shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center shadow-sm" style={{ background: card.iconBg }}>
                        <Icon size={16} className="text-white" />
                      </div>
                    </div>
                    <div className={`text-2xl lg:text-3xl font-bold tabular-nums ${card.text}`}>
                      {card.value}
                    </div>
                    <div className="text-xs text-slate-400 mt-1 font-medium leading-tight">{card.label}</div>
                  </div>
                );
              })}
        </div>

        {/* ── Two-column layout ── */}
        <div className="lg:grid lg:grid-cols-5 lg:gap-6 space-y-4 lg:space-y-0">

          {/* Left 3/5 */}
          <div className="lg:col-span-3 space-y-4">

            {/* Quick Actions */}
            <div className="bg-white rounded-2xl p-4 lg:p-5 border border-slate-100 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-4">Quick Actions</p>
              <div className="grid grid-cols-3 gap-3">
                {QUICK_ACTIONS.map(item => {
                  const Icon = item.icon;
                  const cls = `flex flex-col items-center gap-2.5 py-4 rounded-xl shadow-md ${item.shadow} text-white hover:opacity-90 active:scale-95 transition-all duration-150 w-full`;
                  const bgStyle = { background: item.bg };
                  return item.href ? (
                    <Link key={item.label} href={item.href} className={cls} style={bgStyle}>
                      <Icon size={20} />
                      <span className="text-xs font-semibold">{item.label}</span>
                    </Link>
                  ) : (
                    <button key={item.label} onClick={item.action} className={cls} style={bgStyle}>
                      <Icon size={20} />
                      <span className="text-xs font-semibold">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Recent Activity */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-4 lg:px-5 py-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Activity size={15} className="text-slate-400" />
                  <h2 className="font-semibold text-slate-800 text-sm">Recent Activity</h2>
                </div>
                <Link href="/leads" className="flex items-center gap-1 text-xs text-indigo-600 font-semibold hover:text-indigo-700 transition">
                  View All <ChevronRight size={13} />
                </Link>
              </div>

              {loading ? (
                <div className="p-4 space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="skeleton h-12 rounded-xl" />
                  ))}
                </div>
              ) : activities.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-3xl mb-2">🌱</p>
                  <p className="text-slate-400 text-sm">No activity yet. Add your first lead!</p>
                </div>
              ) : (
                <div className="p-4 space-y-1">
                  {activities.slice(0, 8).map((activity, idx) => {
                    const meta = ACTIVITY_META[activity.type] ?? ACTIVITY_META.added;
                    const Icon = meta.icon;
                    const isLast = idx === Math.min(activities.length, 8) - 1;
                    return (
                      <div key={activity.id} className="flex gap-3">
                        {/* Timeline spine */}
                        <div className="flex flex-col items-center flex-shrink-0 pt-1">
                          <div className={`w-7 h-7 rounded-full ${meta.bg} flex items-center justify-center`}>
                            <Icon size={13} className={meta.color} />
                          </div>
                          {!isLast && <div className="w-px flex-1 bg-slate-100 mt-1 mb-1" />}
                        </div>
                        {/* Content */}
                        <div className={`flex-1 min-w-0 ${!isLast ? 'pb-3' : ''}`}>
                          <p className="text-sm text-slate-700 leading-snug">{activity.description}</p>
                          <p className="text-xs text-slate-400 mt-0.5">{formatRelativeTime(activity.createdAt)}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right 2/5 */}
          <div className="lg:col-span-2 space-y-4">

            {/* Tip of the Day */}
            <div className="relative bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700 rounded-2xl p-5 text-white overflow-hidden shadow-lg shadow-indigo-200">
              <div className="absolute -top-6 -right-6 w-24 h-24 bg-white/10 rounded-full" />
              <div className="absolute bottom-0 left-0 w-16 h-16 bg-white/5 rounded-full translate-y-6 -translate-x-4" />
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-7 h-7 bg-white/20 rounded-lg flex items-center justify-center">
                    <Lightbulb size={14} />
                  </div>
                  <p className="text-xs font-bold text-indigo-200 uppercase tracking-widest">Tip of the Day</p>
                </div>
                <p className="text-sm leading-relaxed text-white/90">{getTodaysTip()}</p>
              </div>
            </div>

            {/* Recent Leads */}
            {recentLeads.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-4 lg:px-5 py-4 border-b border-slate-100">
                  <h2 className="font-semibold text-slate-800 text-sm">Recent Leads</h2>
                  <Link href="/leads" className="flex items-center gap-1 text-xs text-indigo-600 font-semibold hover:text-indigo-700 transition">
                    All <ChevronRight size={13} />
                  </Link>
                </div>
                <div className="divide-y divide-slate-50">
                  {recentLeads.map(lead => {
                    const status = template.statuses.find(s => s.label === lead.status);
                    const initials = lead.name.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase();
                    return (
                      <Link
                        key={lead.id}
                        href={`/leads/${lead.id}`}
                        className="flex items-center gap-3 px-4 lg:px-5 py-3 hover:bg-slate-50/80 transition group"
                      >
                        <div className="w-8 h-8 bg-gradient-to-br from-indigo-400 to-violet-500 rounded-xl flex items-center justify-center text-white font-bold text-xs flex-shrink-0 shadow-sm">
                          {initials}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-slate-800 text-sm truncate group-hover:text-indigo-600 transition">{lead.name}</p>
                          <p className="text-xs text-slate-400 truncate">{lead.category}</p>
                        </div>
                        <span
                          className="text-xs font-semibold px-2 py-0.5 rounded-lg flex-shrink-0"
                          style={{ backgroundColor: (status?.bgColor ?? '#6366f1') + '20', color: status?.bgColor ?? '#6366f1' }}
                        >
                          {lead.status}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <AddLeadModal isOpen={showModal} onClose={() => setShowModal(false)} onSave={handleSaveLead} template={template} />
    </div>
  );
}

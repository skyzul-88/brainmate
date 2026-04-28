'use client';

import { use, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, Phone, MessageCircle, Pencil, Trash2, Clock, AlertCircle, Calendar, CheckCircle2 } from 'lucide-react';
import { useApp } from '@/app/context/AppContext';
import { db, type Lead, type Activity, logActivity } from '@/lib/db';
import AddLeadModal from '@/app/components/AddLeadModal';
import { formatFollowUpDate, formatCurrency, formatRelativeTime, generateWhatsAppUrl, generateCallUrl, vibrate } from '@/lib/utils';

const ACT_ICONS: Record<string, React.ElementType> = {
  added: CheckCircle2, updated: Pencil, status_changed: Clock, followup_done: CheckCircle2, deleted: Trash2,
};
const ACT_COLORS: Record<string, string> = {
  added: 'text-emerald-500 bg-emerald-50', updated: 'text-blue-500 bg-blue-50',
  status_changed: 'text-indigo-500 bg-indigo-50', followup_done: 'text-emerald-500 bg-emerald-50', deleted: 'text-red-500 bg-red-50',
};

const AVATAR_COLORS = ['bg-indigo-500','bg-emerald-500','bg-amber-500','bg-pink-500','bg-blue-500','bg-violet-500'];

export default function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id }        = use(params);
  const router        = useRouter();
  const { template, showToast, showConfetti } = useApp();
  const [lead, setLead]         = useState<Lead | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [showModal, setShowModal]   = useState(false);
  const [loading, setLoading]       = useState(true);

  const loadLead = useCallback(async () => {
    const numId = parseInt(id);
    if (isNaN(numId)) { router.replace('/leads'); return; }
    const [l, acts] = await Promise.all([
      db.leads.get(numId),
      db.activities.where('leadId').equals(numId).reverse().toArray(),
    ]);
    if (!l) { router.replace('/leads'); return; }
    setLead(l);
    setActivities(acts);
    setLoading(false);
  }, [id, router]);

  useEffect(() => { loadLead(); }, [loadLead]);

  const WON = ['Won','Booked','Deal Closed','Policy Issued','Admission Confirmed','Event Done','Confirmed'];

  const handleUpdateLead = async (leadData: Omit<Lead, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!lead?.id) return;
    const now = new Date().toISOString();
    await db.leads.update(lead.id, { ...leadData, updatedAt: now });
    if (lead.status !== leadData.status) {
      await logActivity('status_changed', `${lead.name}: ${lead.status} → ${leadData.status}`, lead.id);
      if (WON.includes(leadData.status)) showConfetti();
    } else {
      await logActivity('updated', `Updated: ${leadData.name}`, lead.id);
    }
    showToast('Lead updated', 'success');
    setShowModal(false);
    await loadLead();
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!lead?.id || lead.status === newStatus) return;
    vibrate(10);
    const now = new Date().toISOString();
    await db.leads.update(lead.id, { status: newStatus, updatedAt: now });
    await logActivity('status_changed', `${lead.name}: ${lead.status} → ${newStatus}`, lead.id);
    if (WON.includes(newStatus)) showConfetti();
    showToast(`Status: ${newStatus}`, 'success');
    await loadLead();
  };

  const handleDelete = async () => {
    if (!lead?.id) return;
    if (!confirm(`Delete "${lead.name}"? This cannot be undone.`)) return;
    vibrate([10, 50, 10]);
    await db.leads.delete(lead.id);
    await logActivity('deleted', `Deleted: ${lead.name}`, lead.id);
    showToast('Lead deleted', 'info');
    router.replace('/leads');
  };

  if (loading) {
    return (
      <div className="p-4 lg:p-8 max-w-3xl mx-auto space-y-4">
        <div className="skeleton h-9 w-24 rounded-xl" />
        <div className="skeleton h-52 rounded-2xl" />
        <div className="skeleton h-36 rounded-2xl" />
      </div>
    );
  }
  if (!lead) return null;

  const statusConfig  = template.statuses.find(s => s.label === lead.status) ?? template.statuses[0];
  const followUp      = formatFollowUpDate(lead.followUpDate);
  const initials      = lead.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const avatarColor   = AVATAR_COLORS[lead.name.charCodeAt(0) % AVATAR_COLORS.length];

  return (
    <div className="min-h-screen bg-bg">
      {/* Header */}
      <div className="bg-surface border-b border-border sticky top-0 z-20">
        <div className="flex items-center justify-between px-4 lg:px-8 pt-10 lg:pt-5 pb-3 max-w-3xl mx-auto">
          <button onClick={() => router.back()} className="flex items-center gap-1 text-sm text-muted hover:text-slate-700 transition">
            <ChevronLeft size={16} /> Back
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-1.5 h-9 px-3 bg-indigo-50 text-primary font-semibold text-sm rounded-xl hover:bg-indigo-100 active:scale-95 transition"
            >
              <Pencil size={14} /> Edit
            </button>
            <button
              onClick={handleDelete}
              className="w-9 h-9 bg-red-50 text-danger flex items-center justify-center rounded-xl hover:bg-red-100 active:scale-95 transition"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>

      <div className="p-4 lg:p-8 max-w-3xl mx-auto space-y-4">
        {/* Main card */}
        <div className="bg-surface rounded-2xl border border-border shadow-sm overflow-hidden">
          {/* Color top bar */}
          <div className="h-1.5" style={{ backgroundColor: statusConfig?.bgColor }} />
          <div className="p-5">
            <div className="flex items-start gap-4">
              <div className={`w-14 h-14 rounded-2xl ${avatarColor} flex items-center justify-center text-white font-bold text-xl flex-shrink-0 shadow-sm`}>
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <h1 className="text-xl font-bold text-slate-800">{lead.name}</h1>
                  <span
                    className="text-xs font-semibold px-2.5 py-1 rounded-lg"
                    style={{ backgroundColor: statusConfig?.bgColor + '20', color: statusConfig?.bgColor }}
                  >
                    {lead.status}
                  </span>
                </div>
                <p className="text-muted text-sm mt-0.5">{lead.phone}</p>
                {lead.email && <p className="text-muted text-sm">{lead.email}</p>}
                <div className="flex flex-wrap gap-2 mt-3">
                  <span className="text-xs bg-slate-100 text-slate-500 font-medium px-2.5 py-1 rounded-md">{lead.category}</span>
                  {lead.estimatedValue && lead.estimatedValue > 0 && (
                    <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-md">
                      {formatCurrency(lead.estimatedValue)}
                    </span>
                  )}
                  {lead.source && (
                    <span className="text-xs text-slate-400 bg-slate-50 px-2.5 py-1 rounded-md">{lead.source}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="grid grid-cols-2 gap-2.5 mt-5">
              <a
                href={generateCallUrl(lead.phone)}
                onClick={() => vibrate(10)}
                className="flex items-center justify-center gap-2 h-11 bg-emerald-50 text-emerald-700 font-semibold text-sm rounded-xl hover:bg-emerald-100 active:scale-95 transition"
              >
                <Phone size={16} /> Call Now
              </a>
              <a
                href={generateWhatsAppUrl(lead.phone, `Hi ${lead.name.split(' ')[0]}, `)}
                target="_blank" rel="noreferrer"
                onClick={() => vibrate(10)}
                className="flex items-center justify-center gap-2 h-11 bg-emerald-50 text-emerald-700 font-semibold text-sm rounded-xl hover:bg-emerald-100 active:scale-95 transition"
              >
                <MessageCircle size={16} /> WhatsApp
              </a>
            </div>
          </div>
        </div>

        {/* Follow-up banner */}
        {lead.followUpDate && (
          <div className={`flex items-center gap-3 p-4 rounded-2xl border ${
            followUp.overdue ? 'bg-red-50 border-red-200' : followUp.urgent ? 'bg-amber-50 border-amber-200' : 'bg-surface border-border'
          }`}>
            {followUp.overdue ? <AlertCircle size={20} className="text-danger flex-shrink-0" />
             : followUp.urgent ? <Clock size={20} className="text-amber-500 flex-shrink-0" />
             : <Calendar size={20} className="text-muted flex-shrink-0" />}
            <div>
              <p className="text-xs font-semibold text-muted uppercase tracking-wide">Follow-up</p>
              <p className={`font-semibold text-sm ${followUp.overdue ? 'text-danger' : followUp.urgent ? 'text-amber-700' : 'text-slate-700'}`}>
                {followUp.label}
              </p>
            </div>
          </div>
        )}

        {/* Status pipeline */}
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-4 lg:p-5">
          <h2 className="text-sm font-semibold text-slate-700 mb-3">Update Status</h2>
          <div className="flex flex-wrap gap-2">
            {template.statuses.map(s => (
              <button
                key={s.label}
                onClick={() => handleStatusChange(s.label)}
                className={`text-xs font-semibold px-3 py-1.5 rounded-xl transition active:scale-90 border ${
                  lead.status === s.label ? 'ring-2 ring-offset-1 opacity-100' : 'opacity-60 hover:opacity-90'
                }`}
                style={{
                  backgroundColor: s.bgColor + '15',
                  color: s.bgColor,
                  borderColor: s.bgColor + '40',
                  ...(lead.status === s.label ? { ringColor: s.bgColor } : {}),
                }}
              >
                {lead.status === s.label && '✓ '}{s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Details */}
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-4 lg:p-5">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Details</h2>
          <div className="space-y-3">
            {lead.source && <Row label="Lead Source" value={lead.source} />}
            {lead.followUpDate && (
              <Row label="Follow-up Date" value={new Date(lead.followUpDate + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })} />
            )}
            {lead.assignedTo && <Row label="Assigned To" value={lead.assignedTo} />}
            {template.extraFields.map(field => {
              const val = lead.customFields?.[field.name];
              if (!val) return null;
              return <Row key={field.name} label={field.label} value={val} />;
            })}
          </div>
          {lead.notes && (
            <div className="mt-4 pt-4 border-t border-border">
              <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Notes</p>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{lead.notes}</p>
            </div>
          )}
        </div>

        {/* Meta timestamps */}
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: 'Added', value: formatRelativeTime(lead.createdAt) },
            { label: 'Updated', value: formatRelativeTime(lead.updatedAt) },
          ].map(m => (
            <div key={m.label} className="bg-surface rounded-xl border border-border p-3 text-center">
              <p className="text-xs text-muted">{m.label}</p>
              <p className="text-sm font-semibold text-slate-700 mt-0.5">{m.value}</p>
            </div>
          ))}
        </div>

        {/* Activity */}
        {activities.length > 0 && (
          <div className="bg-surface rounded-2xl border border-border shadow-sm overflow-hidden">
            <div className="px-4 lg:px-5 py-3.5 border-b border-border">
              <h2 className="text-sm font-semibold text-slate-700">Activity History</h2>
            </div>
            <div className="divide-y divide-border">
              {activities.map(act => {
                const Icon  = ACT_ICONS[act.type] ?? CheckCircle2;
                const color = ACT_COLORS[act.type] ?? 'text-slate-500 bg-slate-50';
                return (
                  <div key={act.id} className="flex items-start gap-3 px-4 lg:px-5 py-3">
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${color}`}>
                      <Icon size={13} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-slate-700 leading-snug">{act.description}</p>
                      <p className="text-xs text-muted mt-0.5">{formatRelativeTime(act.createdAt)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <div className="h-4" />
      </div>

      <AddLeadModal isOpen={showModal} onClose={() => setShowModal(false)} onSave={handleUpdateLead} template={template} editLead={lead} />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-start gap-4">
      <span className="text-xs font-medium text-muted flex-shrink-0 w-28">{label}</span>
      <span className="text-sm text-slate-700 font-medium text-right">{value}</span>
    </div>
  );
}

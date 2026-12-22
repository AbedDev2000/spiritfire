import React, { useState } from 'react';
import { Calendar, Check, Mail, Plus, ShoppingBag, Trash2, Users, X } from 'lucide-react';
import type {
  AttendanceRecord,
  CommunityMember,
  EventItem,
  ShopProduct,
} from '../../types';
import { api, type ContactInboxMessage } from '../../lib/api';
import { formatFCFA } from '../../lib/format';
import { ImageUploadField, inputCls } from './AdminShared';

interface AdminMinistryTabProps {
  events: EventItem[];
  products: ShopProduct[];
  members: CommunityMember[];
  attendances: AttendanceRecord[];
  messages: ContactInboxMessage[];
  onEventAdded: (e: EventItem) => void;
  onProductAdded: (p: ShopProduct) => void;
  onProductStockUpdated: (p: ShopProduct) => void;
  onMemberUpdated: (m: CommunityMember) => void;
  onAttendanceUpdated: (a: AttendanceRecord) => void;
  onRequestDelete: (
    type: 'event' | 'product' | 'member' | 'attendance' | 'message',
    id: string,
    title: string
  ) => void;
  onNotify: (type: 'success' | 'error', title: string, message?: string) => void;
}

export const AdminMinistryTab: React.FC<AdminMinistryTabProps> = ({
  events,
  products,
  members,
  attendances,
  messages,
  onEventAdded,
  onProductAdded,
  onProductStockUpdated,
  onMemberUpdated,
  onAttendanceUpdated,
  onRequestDelete,
  onNotify,
}) => {
  // Event state
  const [evTitle, setEvTitle] = useState('');
  const [evDay, setEvDay] = useState('15');
  const [evMonth, setEvMonth] = useState('Nov');
  const [evTime, setEvTime] = useState('19:30');
  const [evLocation, setEvLocation] = useState('Brazzaville');
  const [evTag, setEvTag] = useState<EventItem['tag']>('Concert');
  const [evMaxSeats, setEvMaxSeats] = useState(200);
  const [evDesc, setEvDesc] = useState('');

  // Product state
  const [prTitle, setPrTitle] = useState('');
  const [prPrice, setPrPrice] = useState(15000);
  const [prStock, setPrStock] = useState(10);
  const [prImage, setPrImage] = useState('asset:hero');

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { event } = await api.admin.createEvent({
        title: evTitle,
        day: evDay,
        month: evMonth,
        time: evTime,
        location: evLocation,
        tag: evTag,
        maxSeats: evMaxSeats,
        description: evDesc,
        image: 'asset:concert',
      });
      onEventAdded(event);
      setEvTitle('');
      setEvDesc('');
      onNotify('success', 'Événement créé', event.title);
    } catch (err) {
      onNotify('error', 'Erreur', err instanceof Error ? err.message : undefined);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { product } = await api.admin.createProduct({
        title: prTitle,
        price: prPrice,
        stock: prStock,
        image: prImage || 'asset:hero',
        category: 'clothing',
      });
      onProductAdded(product);
      setPrTitle('');
      onNotify('success', 'Article ajouté', product.title);
    } catch (err) {
      onNotify('error', 'Erreur', err instanceof Error ? err.message : undefined);
    }
  };

  const handleAdjustStock = async (p: ShopProduct, delta: number) => {
    try {
      const { product } = await api.admin.updateProductStock(p.id, Math.max(0, p.stock + delta));
      onProductStockUpdated(product);
    } catch (err) {
      onNotify('error', 'Erreur stock', err instanceof Error ? err.message : undefined);
    }
  };

  const handleMemberDecision = async (m: CommunityMember, status: 'approved' | 'rejected') => {
    try {
      const { member } = await api.admin.updateMemberStatus(m.id, status);
      onMemberUpdated(member);
      onNotify('success', status === 'approved' ? 'Membre approuvé' : 'Demande refusée', m.name);
    } catch (err) {
      onNotify('error', 'Erreur', err instanceof Error ? err.message : undefined);
    }
  };

  const handleAttendanceDecision = async (a: AttendanceRecord, status: 'approved' | 'rejected') => {
    try {
      const { attendance } = await api.admin.updateAttendance(a.id, status);
      onAttendanceUpdated(attendance);
      onNotify('success', status === 'approved' ? 'Présence validée' : 'Présence refusée', a.memberName);
    } catch (err) {
      onNotify('error', 'Erreur', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-10">
      {/* Events */}
      <section className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-5">
        <h2 className="font-headline text-xl font-bold inline-flex items-center gap-2">
          <Calendar className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
          <span>Événements ({events.length})</span>
        </h2>
        <form onSubmit={handleAddEvent} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input type="text" required placeholder="Titre" value={evTitle} onChange={(e) => setEvTitle(e.target.value)} className={`${inputCls} sm:col-span-2`} />
          <input type="text" required placeholder="Jour (ex: 15)" value={evDay} onChange={(e) => setEvDay(e.target.value)} className={inputCls} />
          <input type="text" required placeholder="Mois (ex: Nov)" value={evMonth} onChange={(e) => setEvMonth(e.target.value)} className={inputCls} />
          <input type="text" required placeholder="Heure" value={evTime} onChange={(e) => setEvTime(e.target.value)} className={inputCls} />
          <input type="text" required placeholder="Lieu" value={evLocation} onChange={(e) => setEvLocation(e.target.value)} className={inputCls} />
          <select value={evTag} onChange={(e) => setEvTag(e.target.value as EventItem['tag'])} className={inputCls}>
            <option value="Concert">Concert</option>
            <option value="Veillée">Veillée</option>
            <option value="Prière">Prière</option>
            <option value="Répétition">Répétition</option>
          </select>
          <input type="number" min={1} placeholder="Places max" value={evMaxSeats} onChange={(e) => setEvMaxSeats(Number(e.target.value))} className={inputCls} />
          <input type="text" placeholder="Description" value={evDesc} onChange={(e) => setEvDesc(e.target.value)} className={`${inputCls} sm:col-span-3`} />
          <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#c62828] text-white text-sm font-bold">
            <Plus className="w-4 h-4" /> Créer
          </button>
        </form>
        <div className="divide-y divide-[#e8dfd4] dark:divide-[#241f1c]">
          {events.map((ev) => (
            <div key={ev.id} className="py-3 flex items-center justify-between gap-3 text-sm">
              <div className="min-w-0">
                <p className="font-bold truncate">{ev.title}</p>
                <p className="text-xs text-[#6e5f56] dark:text-[#a8988d] tabular-nums">
                  {ev.day} {ev.month} · {ev.time} · {ev.location} · {ev.registeredCount}/{ev.maxSeats} inscrits
                </p>
              </div>
              <button onClick={() => onRequestDelete('event', ev.id, ev.title)} className="p-1.5 text-[#c62828] hover:bg-[#c62828]/10 rounded">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Members */}
      <section className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-4">
        <h2 className="font-headline text-xl font-bold inline-flex items-center gap-2">
          <Users className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
          <span>Membres & Candidatures ({members.length})</span>
        </h2>
        <div className="divide-y divide-[#e8dfd4] dark:divide-[#241f1c]">
          {members.map((m) => (
            <div key={m.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
              <div className="min-w-0">
                <p className="font-bold">
                  {m.name}{' '}
                  <span className="text-xs font-semibold text-[#6e5f56] dark:text-[#a8988d]">
                    · {m.role} · {m.approvalStatus === 'approved' ? 'Approuvé' : m.approvalStatus === 'pending' ? 'En attente' : 'Refusé'}
                  </span>
                </p>
                <p className="text-xs text-[#6e5f56] dark:text-[#a8988d] truncate">{m.email}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {m.approvalStatus !== 'approved' && (
                  <button
                    onClick={() => handleMemberDecision(m, 'approved')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#1b7f46] text-white text-xs font-bold"
                  >
                    <Check className="w-3.5 h-3.5" /> Approuver
                  </button>
                )}
                {m.approvalStatus === 'pending' && (
                  <button
                    onClick={() => handleMemberDecision(m, 'rejected')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#8a5a18] text-white text-xs font-bold"
                  >
                    <X className="w-3.5 h-3.5" /> Refuser
                  </button>
                )}
                <button
                  onClick={() => onRequestDelete('member', m.id, m.name)}
                  className="p-1.5 text-[#c62828] hover:bg-[#c62828]/10 rounded"
                  title="Supprimer définitivement"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Attendances */}
      {attendances.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-4">
          <h2 className="font-headline text-xl font-bold">
            Présences déclarées ({attendances.length})
          </h2>
          <div className="divide-y divide-[#e8dfd4] dark:divide-[#241f1c]">
            {attendances.map((a) => (
              <div key={a.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-bold">
                    {a.memberName} · <span className="font-normal text-[#6e5f56] dark:text-[#a8988d]">{a.activityTitle}</span>
                  </p>
                  <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">
                    {a.date} · {a.status === 'approved' ? 'Validée' : a.status === 'pending' ? 'En attente' : 'Refusée'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {a.status !== 'approved' && (
                    <button onClick={() => handleAttendanceDecision(a, 'approved')} className="px-2.5 py-1.5 rounded bg-[#1b7f46] text-white text-xs font-bold">
                      Valider
                    </button>
                  )}
                  <button onClick={() => onRequestDelete('attendance', a.id, a.memberName)} className="p-1.5 text-[#c62828] rounded hover:bg-[#c62828]/10">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Shop Products */}
      <section className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-4">
        <h2 className="font-headline text-xl font-bold inline-flex items-center gap-2">
          <ShoppingBag className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
          <span>Boutique ({products.length})</span>
        </h2>
        <form onSubmit={handleAddProduct} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <input type="text" required placeholder="Nom de l’article" value={prTitle} onChange={(e) => setPrTitle(e.target.value)} className={`${inputCls} sm:col-span-2`} />
          <input type="number" step="500" min={0} placeholder="Prix (FCFA)" value={prPrice} onChange={(e) => setPrPrice(Number(e.target.value))} className={inputCls} />
          <input type="number" min={0} placeholder="Stock" value={prStock} onChange={(e) => setPrStock(Number(e.target.value))} className={inputCls} />
          <div className="sm:col-span-3">
            <ImageUploadField label="Image produit" value={prImage} onChange={setPrImage} onError={(m) => onNotify('error', 'Erreur', m)} onSuccess={(m) => onNotify('success', 'Importée', m)} />
          </div>
          <button type="submit" className="py-2.5 rounded-lg bg-[#c62828] text-white text-sm font-bold">
            Ajouter
          </button>
        </form>
        <div className="divide-y divide-[#e8dfd4] dark:divide-[#241f1c]">
          {products.map((p) => (
            <div key={p.id} className="py-3 flex items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-bold">{p.title}</p>
                <p className="text-xs text-[#6e5f56] dark:text-[#a8988d] tabular-nums">{formatFCFA(p.price)} · Stock : {p.stock}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button onClick={() => handleAdjustStock(p, -1)} className="px-2.5 py-1 rounded bg-[#f0e8dd] dark:bg-[#241f1c] text-xs font-bold">-1</button>
                <button onClick={() => handleAdjustStock(p, 5)} className="px-2.5 py-1 rounded bg-[#f0e8dd] dark:bg-[#241f1c] text-xs font-bold">+5</button>
                <button onClick={() => onRequestDelete('product', p.id, p.title)} className="p-1.5 text-[#c62828] rounded hover:bg-[#c62828]/10">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Contact Inbox */}
      <section className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-4">
        <h2 className="font-headline text-xl font-bold inline-flex items-center gap-2">
          <Mail className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
          <span>Messages reçus ({messages.length})</span>
        </h2>
        {messages.length === 0 ? (
          <p className="text-sm text-[#6e5f56] dark:text-[#a8988d]">Aucun message pour le moment.</p>
        ) : (
          <div className="divide-y divide-[#e8dfd4] dark:divide-[#241f1c]">
            {messages.map((msg) => (
              <div key={msg.id} className="py-3 flex items-start justify-between gap-4 text-sm">
                <div className="space-y-1">
                  <p className="font-bold">{msg.subject} <span className="font-normal text-[#6e5f56] dark:text-[#a8988d]">— {msg.name} ({msg.email})</span></p>
                  <p className="text-xs text-[#4f433b] dark:text-[#cfc3b8]">{msg.message}</p>
                </div>
                <button onClick={() => onRequestDelete('message', String(msg.id), msg.subject)} className="p-1.5 text-[#c62828] rounded hover:bg-[#c62828]/10 shrink-0">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

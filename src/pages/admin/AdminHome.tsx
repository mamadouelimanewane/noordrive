import { useState } from 'react';
import Layout from '../../components/Layout';
import { useStore } from '../../store/useStore';
import { formatFcfa } from '../../lib/geo';

const TABS = [
  { key: 'overview', label: "Vue d'ensemble" },
  { key: 'requests', label: 'Courses' },
  { key: 'loans', label: 'NOORDRIVE.Money' },
];

const COMMISSION_RATE = 0.12;

export default function AdminHome() {
  const [tab, setTab] = useState('overview');
  const requests = useStore((s) => s.requests);
  const drivers = useStore((s) => s.drivers);
  const passengers = useStore((s) => s.passengers);
  const loans = useStore((s) => s.loans);
  const setLoanStatus = useStore((s) => s.setLoanStatus);

  const termines = requests.filter((r) => r.status === 'termine');
  const enCours = requests.filter((r) => r.status === 'attribue' || r.status === 'en_cours');
  const revenuBrut = termines.reduce((sum, r) => sum + r.proposedPrice, 0);
  const commission = Math.round(revenuBrut * COMMISSION_RATE);
  const activeDrivers = Object.values(drivers).filter((d) => d.isOnline);
  const realDrivers = Object.values(drivers).filter((d) => !d.isBot);
  const realPassengers = Object.values(passengers);

  return (
    <Layout tabs={TABS} activeTab={tab} onTabChange={setTab}>
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard label="Courses en cours" value={String(enCours.length)} />
            <StatCard label="Courses terminées" value={String(termines.length)} />
            <StatCard label="Chauffeurs en ligne" value={String(activeDrivers.length)} />
            <StatCard label="Commission plateforme" value={formatFcfa(commission)} highlight />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard label="Chauffeurs inscrits" value={String(realDrivers.length)} />
            <StatCard label="Passagers inscrits" value={String(realPassengers.length)} />
            <StatCard label="Volume total" value={formatFcfa(revenuBrut)} />
            <StatCard label="Demandes de crédit" value={String(loans.filter((l) => l.status === 'en_attente').length)} />
          </div>
        </div>
      )}

      {tab === 'requests' && (
        <div className="space-y-2">
          {requests.length === 0 && <p className="text-gray-400 text-sm text-center py-10">Aucune course pour le moment.</p>}
          {requests.map((r) => (
            <div key={r.id} className="bg-white border rounded-xl p-3 flex items-center justify-between text-sm">
              <div>
                <span className="font-medium">{r.pickup.label} → {r.dropoff.label}</span>
                <span className="text-gray-400 ml-2 capitalize">({r.type})</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-noordrive-green font-semibold">{formatFcfa(r.proposedPrice)}</span>
                <StatusPill status={r.status} />
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'loans' && (
        <div className="space-y-3">
          {loans.length === 0 && <p className="text-gray-400 text-sm text-center py-10">Aucune demande de crédit.</p>}
          {loans.map((l) => (
            <div key={l.id} className="bg-white border rounded-xl p-4 flex items-center justify-between">
              <div>
                <div className="font-medium">{l.driverName} · {formatFcfa(l.montant)}</div>
                <div className="text-xs text-gray-500">{l.motif} · {l.dureeMois} mois · mensualité {formatFcfa(l.mensualite)}</div>
              </div>
              {l.status === 'en_attente' ? (
                <div className="flex gap-2">
                  <button onClick={() => setLoanStatus(l.id, 'approuve')} className="bg-noordrive-green text-white text-xs font-semibold px-3 py-1.5 rounded-full">Approuver</button>
                  <button onClick={() => setLoanStatus(l.id, 'refuse')} className="border text-xs font-semibold px-3 py-1.5 rounded-full text-noordrive-red">Refuser</button>
                </div>
              ) : (
                <StatusPill status={l.status} />
              )}
            </div>
          ))}
        </div>
      )}
    </Layout>
  );
}

function StatCard({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`border rounded-xl p-4 ${highlight ? 'bg-noordrive-black text-white' : 'bg-white'}`}>
      <div className={`text-xs ${highlight ? 'text-white/60' : 'text-gray-500'}`}>{label}</div>
      <div className="text-xl font-bold mt-1">{value}</div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; color: string }> = {
    recherche: { label: 'Recherche', color: 'bg-gray-100 text-gray-600' },
    negociation: { label: 'Négociation', color: 'bg-yellow-50 text-yellow-700' },
    attribue: { label: 'Attribué', color: 'bg-blue-50 text-blue-600' },
    en_cours: { label: 'En cours', color: 'bg-blue-50 text-blue-600' },
    termine: { label: 'Terminé', color: 'bg-noordrive-green/10 text-noordrive-green' },
    annule: { label: 'Annulé', color: 'bg-red-50 text-noordrive-red' },
    en_attente: { label: 'En attente', color: 'bg-gray-100 text-gray-600' },
    approuve: { label: 'Approuvé', color: 'bg-noordrive-green/10 text-noordrive-green' },
    refuse: { label: 'Refusé', color: 'bg-red-50 text-noordrive-red' },
    rembourse: { label: 'Remboursé', color: 'bg-gray-100 text-gray-600' },
  };
  const s = map[status] ?? { label: status, color: 'bg-gray-100 text-gray-600' };
  return <span className={`text-xs font-medium px-2 py-1 rounded-full ${s.color}`}>{s.label}</span>;
}

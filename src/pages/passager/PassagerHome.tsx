import { useMemo, useState } from 'react';
import Layout from '../../components/Layout';
import { useStore } from '../../store/useStore';
import PlaceSelect from '../../components/PlaceSelect';
import OffersList from '../../components/OffersList';
import TrackingPanel from '../../components/TrackingPanel';
import MapView from '../../components/MapView';
import { suggestedPrice, formatFcfa } from '../../lib/geo';
import { CITY_COORDS } from '../../data/cities';
import { VILLES_INTERCITY } from '../../types';
import type { GeoPoint, ServiceType } from '../../types';

const TABS = [
  { key: 'ride', label: 'Course' },
  { key: 'delivery', label: 'Livraison' },
  { key: 'intercity', label: 'Ville à ville' },
  { key: 'historique', label: 'Historique' },
];

export default function PassagerHome() {
  const [tab, setTab] = useState('ride');
  const currentUser = useStore((s) => s.currentUser)!;
  const allRequests = useStore((s) => s.requests);
  const requests = useMemo(() => allRequests.filter((r) => r.passengerId === currentUser.id), [allRequests, currentUser.id]);
  const createRequest = useStore((s) => s.createRequest);
  const acceptOffer = useStore((s) => s.acceptOffer);
  const cancelRequest = useStore((s) => s.cancelRequest);

  const activeRequest = requests.find(
    (r) => r.status !== 'annule' && (r.status !== 'termine' || !r.ratingDriver),
  );

  if (activeRequest) {
    return (
      <Layout tabs={TABS} activeTab={tab} onTabChange={setTab}>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">Votre demande en cours</h2>
            {(activeRequest.status === 'recherche' || activeRequest.status === 'negociation') && (
              <button
                onClick={() => cancelRequest(activeRequest.id)}
                className="text-noordrive-red text-sm font-medium"
              >
                Annuler
              </button>
            )}
          </div>
          {activeRequest.status === 'recherche' || activeRequest.status === 'negociation' ? (
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div className="bg-white border rounded-xl p-4 text-sm text-gray-500">
                  {activeRequest.pickup.label} → {activeRequest.dropoff.label} · votre prix proposé :{' '}
                  <span className="font-semibold text-noordrive-black">{formatFcfa(activeRequest.proposedPrice)}</span>
                </div>
                <OffersList offers={activeRequest.offers} onAccept={(offerId) => acceptOffer(activeRequest.id, offerId)} />
              </div>
              <div className="h-72 md:h-full min-h-72">
                <MapView pickup={activeRequest.pickup} dropoff={activeRequest.dropoff} />
              </div>
            </div>
          ) : (
            <TrackingPanel request={activeRequest} viewerRole="passager" />
          )}
        </div>
      </Layout>
    );
  }

  return (
    <Layout tabs={TABS} activeTab={tab} onTabChange={setTab}>
      {tab === 'ride' && <RideForm onCreate={createRequest} />}
      {tab === 'delivery' && <DeliveryForm onCreate={createRequest} />}
      {tab === 'intercity' && <IntercityForm onCreate={createRequest} />}
      {tab === 'historique' && <Historique requests={requests} />}
    </Layout>
  );
}

function RideForm({ onCreate }: { onCreate: ReturnType<typeof useStore.getState>['createRequest'] }) {
  const [pickup, setPickup] = useState<GeoPoint | null>(null);
  const [dropoff, setDropoff] = useState<GeoPoint | null>(null);
  const [price, setPrice] = useState<number>(0);

  const suggestion = pickup && dropoff ? suggestedPrice(pickup, dropoff) : null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pickup || !dropoff || price <= 0) return;
    onCreate({ type: 'ride' as ServiceType, pickup, dropoff, proposedPrice: price });
  }

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <form onSubmit={handleSubmit} className="bg-white border rounded-xl p-5 space-y-4">
        <h2 className="font-bold text-lg mb-1">Demander une course</h2>
        <PlaceSelect label="Départ" value={pickup?.label ?? ''} onChange={setPickup} />
        <PlaceSelect label="Arrivée" value={dropoff?.label ?? ''} onChange={setDropoff} />
        {suggestion && (
          <p className="text-xs text-gray-500">Prix suggéré pour ce trajet : {formatFcfa(suggestion)}</p>
        )}
        <div>
          <label className="text-xs font-medium text-gray-500">Votre prix proposé (FCFA)</label>
          <input
            type="number"
            min={100}
            step={50}
            value={price || ''}
            onChange={(e) => setPrice(Number(e.target.value))}
            className="w-full border rounded-lg px-3 py-2 mt-1"
            placeholder={suggestion ? String(suggestion) : '1000'}
          />
        </div>
        <button
          disabled={!pickup || !dropoff || price <= 0}
          className="w-full bg-noordrive-green disabled:opacity-40 hover:bg-noordrive-green-dark transition text-white py-3 rounded-full font-semibold"
        >
          Envoyer ma demande
        </button>
      </form>
      <div className="h-72 md:h-full min-h-72">
        <MapView pickup={pickup ?? undefined} dropoff={dropoff ?? undefined} />
      </div>
    </div>
  );
}

function DeliveryForm({ onCreate }: { onCreate: ReturnType<typeof useStore.getState>['createRequest'] }) {
  const [pickup, setPickup] = useState<GeoPoint | null>(null);
  const [dropoff, setDropoff] = useState<GeoPoint | null>(null);
  const [price, setPrice] = useState<number>(0);
  const [description, setDescription] = useState('');
  const [taille, setTaille] = useState<'petit' | 'moyen' | 'grand'>('petit');
  const [destNom, setDestNom] = useState('');
  const [destPhone, setDestPhone] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pickup || !dropoff || price <= 0) return;
    onCreate({
      type: 'delivery' as ServiceType,
      pickup,
      dropoff,
      proposedPrice: price,
      packageInfo: { description, taille, destinataireNom: destNom, destinatairePhone: destPhone },
    });
  }

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <form onSubmit={handleSubmit} className="bg-white border rounded-xl p-5 space-y-4">
        <h2 className="font-bold text-lg mb-1">Envoyer un colis</h2>
        <PlaceSelect label="Point de collecte" value={pickup?.label ?? ''} onChange={setPickup} />
        <PlaceSelect label="Point de livraison" value={dropoff?.label ?? ''} onChange={setDropoff} />
        <div>
          <label className="text-xs font-medium text-gray-500">Description du colis</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className="w-full border rounded-lg px-3 py-2 mt-1" placeholder="Documents, vêtements..." />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-500">Taille</label>
          <select value={taille} onChange={(e) => setTaille(e.target.value as typeof taille)} className="w-full border rounded-lg px-3 py-2 mt-1">
            <option value="petit">Petit</option>
            <option value="moyen">Moyen</option>
            <option value="grand">Grand</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-gray-500">Nom du destinataire</label>
            <input value={destNom} onChange={(e) => setDestNom(e.target.value)} className="w-full border rounded-lg px-3 py-2 mt-1" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-500">Téléphone destinataire</label>
            <input value={destPhone} onChange={(e) => setDestPhone(e.target.value)} className="w-full border rounded-lg px-3 py-2 mt-1" />
          </div>
        </div>
        <div>
          <label className="text-xs font-medium text-gray-500">Votre prix proposé (FCFA)</label>
          <input type="number" min={100} step={50} value={price || ''} onChange={(e) => setPrice(Number(e.target.value))} className="w-full border rounded-lg px-3 py-2 mt-1" placeholder="1500" />
        </div>
        <button
          disabled={!pickup || !dropoff || price <= 0}
          className="w-full bg-noordrive-green disabled:opacity-40 hover:bg-noordrive-green-dark transition text-white py-3 rounded-full font-semibold"
        >
          Envoyer ma demande
        </button>
      </form>
      <div className="h-72 md:h-full min-h-72">
        <MapView pickup={pickup ?? undefined} dropoff={dropoff ?? undefined} />
      </div>
    </div>
  );
}

function IntercityForm({ onCreate }: { onCreate: ReturnType<typeof useStore.getState>['createRequest'] }) {
  const [villeDepart, setVilleDepart] = useState('Dakar');
  const [villeArrivee, setVilleArrivee] = useState('Thiès');
  const [dateDepart, setDateDepart] = useState('');
  const [places, setPlaces] = useState(1);
  const [price, setPrice] = useState<number>(0);

  const pickup = CITY_COORDS[villeDepart];
  const dropoff = CITY_COORDS[villeArrivee];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (villeDepart === villeArrivee || price <= 0 || !dateDepart) return;
    onCreate({
      type: 'intercity' as ServiceType,
      pickup,
      dropoff,
      proposedPrice: price,
      intercityInfo: { villeDepart, villeArrivee, dateDepart, places },
    });
  }

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <form onSubmit={handleSubmit} className="bg-white border rounded-xl p-5 space-y-4">
        <h2 className="font-bold text-lg mb-1">Trajet ville à ville</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-gray-500">Ville de départ</label>
            <select value={villeDepart} onChange={(e) => setVilleDepart(e.target.value)} className="w-full border rounded-lg px-3 py-2 mt-1">
              {VILLES_INTERCITY.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-500">Ville d'arrivée</label>
            <select value={villeArrivee} onChange={(e) => setVilleArrivee(e.target.value)} className="w-full border rounded-lg px-3 py-2 mt-1">
              {VILLES_INTERCITY.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-gray-500">Date de départ</label>
            <input type="date" value={dateDepart} onChange={(e) => setDateDepart(e.target.value)} className="w-full border rounded-lg px-3 py-2 mt-1" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-500">Places</label>
            <input type="number" min={1} max={4} value={places} onChange={(e) => setPlaces(Number(e.target.value))} className="w-full border rounded-lg px-3 py-2 mt-1" />
          </div>
        </div>
        <div>
          <label className="text-xs font-medium text-gray-500">Votre prix proposé (FCFA)</label>
          <input type="number" min={500} step={100} value={price || ''} onChange={(e) => setPrice(Number(e.target.value))} className="w-full border rounded-lg px-3 py-2 mt-1" placeholder="8000" />
        </div>
        <button
          disabled={villeDepart === villeArrivee || price <= 0 || !dateDepart}
          className="w-full bg-noordrive-green disabled:opacity-40 hover:bg-noordrive-green-dark transition text-white py-3 rounded-full font-semibold"
        >
          Envoyer ma demande
        </button>
      </form>
      <div className="h-72 md:h-full min-h-72">
        <MapView pickup={pickup} dropoff={dropoff} center={pickup} />
      </div>
    </div>
  );
}

const TYPE_LABEL: Record<string, string> = { ride: 'Course', delivery: 'Livraison', intercity: 'Ville à ville' };

function Historique({ requests }: { requests: ServiceRequestArray }) {
  const done = requests.filter((r) => r.status === 'termine' || r.status === 'annule');
  if (done.length === 0) return <p className="text-gray-400 text-sm text-center py-10">Aucun historique pour l'instant.</p>;
  return (
    <div className="space-y-3">
      {done.map((r) => (
        <div key={r.id} className="bg-white border rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="font-medium">{r.pickup.label} → {r.dropoff.label}</div>
            <div className="text-xs text-gray-500">{TYPE_LABEL[r.type]} · {new Date(r.createdAt).toLocaleString('fr-FR')}</div>
          </div>
          <div className="text-right">
            <div className={`font-bold ${r.status === 'termine' ? 'text-noordrive-green' : 'text-noordrive-red'}`}>
              {r.status === 'termine' ? formatFcfa(r.proposedPrice) : 'Annulé'}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

type ServiceRequestArray = ReturnType<typeof useStore.getState>['requests'];

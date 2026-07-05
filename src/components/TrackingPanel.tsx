import { useState } from 'react';
import type { ServiceRequest } from '../types';
import MapView from './MapView';
import ChatBox from './ChatBox';
import StarRating from './StarRating';
import { formatFcfa } from '../lib/geo';
import { useStore } from '../store/useStore';

const STATUS_LABEL: Record<string, string> = {
  attribue: 'Le chauffeur arrive vers vous',
  en_cours: 'Trajet en cours',
  termine: 'Trajet terminé',
};

export default function TrackingPanel({ request, viewerRole }: { request: ServiceRequest; viewerRole: 'passager' | 'chauffeur' }) {
  const rateRequest = useStore((s) => s.rateRequest);
  const [stars, setStars] = useState(5);
  const alreadyRated = viewerRole === 'passager' ? request.ratingDriver : request.ratingPassenger;

  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className="space-y-3">
        <div className="bg-white border rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold">{STATUS_LABEL[request.status] ?? request.status}</span>
            <span className="font-bold text-noordrive-green">{formatFcfa(request.proposedPrice)}</span>
          </div>
          <div className="text-sm text-gray-500">
            {request.pickup.label} → {request.dropoff.label}
          </div>
        </div>

        {request.status === 'termine' && !alreadyRated && (
          <div className="bg-white border rounded-xl p-4 text-center space-y-3">
            <p className="text-sm font-medium">Notez {viewerRole === 'passager' ? 'le chauffeur' : 'le passager'}</p>
            <div className="flex justify-center">
              <StarRating value={stars} onChange={setStars} />
            </div>
            <div className="flex gap-2 justify-center">
              <button
                onClick={() => rateRequest(request.id, stars, viewerRole === 'passager' ? 'driver' : 'passenger')}
                className="bg-noordrive-black text-white px-5 py-2 rounded-full text-sm font-semibold"
              >
                Envoyer la note
              </button>
              <button
                onClick={() => rateRequest(request.id, -1, viewerRole === 'passager' ? 'driver' : 'passenger')}
                className="text-gray-400 px-3 py-2 text-sm"
              >
                Passer
              </button>
            </div>
          </div>
        )}
        {request.status === 'termine' && alreadyRated !== undefined && (
          <div className="bg-white border rounded-xl p-4 text-center text-sm text-gray-500">
            {alreadyRated > 0 ? `Merci pour votre note ★ ${alreadyRated}` : 'Trajet clôturé.'}
          </div>
        )}

        <ChatBox requestId={request.id} />
      </div>
      <div className="h-72 md:h-full min-h-72">
        <MapView pickup={request.pickup} dropoff={request.dropoff} driverPosition={request.driverPosition} />
      </div>
    </div>
  );
}

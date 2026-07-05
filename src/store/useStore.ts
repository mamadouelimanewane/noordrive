import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  Driver,
  Passenger,
  User,
  ServiceRequest,
  ServiceType,
  Offer,
  GeoPoint,
  ChatMessage,
  LoanRequest,
  LoanStatus,
  PackageInfo,
  IntercityInfo,
  Role,
} from '../types';
import { generateBotDrivers } from '../data/bots';
import { moveToward, isClose, distanceKm } from '../lib/geo';

const COMMISSION_RATE = 0.12;
const AVATAR_COLORS = ['#0a8f4c', '#f5b301', '#2563eb', '#e33', '#7c3aed', '#0891b2'];

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
}

interface StoreState {
  currentUser: (User & { walletBalance?: number }) | null;
  passengers: Record<string, Passenger>;
  drivers: Record<string, Driver>;
  requests: ServiceRequest[];
  messages: ChatMessage[];
  loans: LoanRequest[];

  register: (name: string, phone: string, role: Role, vehicle?: Driver['vehicle']) => { ok: boolean; error?: string };
  login: (phone: string, role: Role) => { ok: boolean; error?: string };
  logout: () => void;

  createRequest: (params: {
    type: ServiceType;
    pickup: GeoPoint;
    dropoff: GeoPoint;
    proposedPrice: number;
    packageInfo?: PackageInfo;
    intercityInfo?: IntercityInfo;
  }) => string;
  driverMakeOffer: (requestId: string, driverId: string, price: number, etaMin: number) => void;
  acceptOffer: (requestId: string, offerId: string) => void;
  cancelRequest: (requestId: string) => void;
  tick: () => void;
  sendMessage: (requestId: string, text: string) => void;
  rateRequest: (requestId: string, stars: number, target: 'driver' | 'passenger') => void;
  driverSetOnline: (driverId: string, isOnline: boolean) => void;

  requestLoan: (driverId: string, montant: number, motif: string, dureeMois: number) => void;
  setLoanStatus: (loanId: string, status: LoanStatus) => void;
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      currentUser: null,
      passengers: {},
      drivers: generateBotDrivers(18).reduce((acc, d) => ({ ...acc, [d.id]: d }), {}),
      requests: [],
      messages: [],
      loans: [],

      register: (name, phone, role, vehicle) => {
        const state = get();
        const existing =
          role === 'chauffeur'
            ? Object.values(state.drivers).find((d) => d.phone === phone)
            : Object.values(state.passengers).find((p) => p.phone === phone);
        if (existing) return { ok: false, error: 'Ce numéro est déjà utilisé.' };

        if (role === 'chauffeur') {
          if (!vehicle) return { ok: false, error: 'Informations véhicule requises.' };
          const driver: Driver = {
            id: uid('driver'),
            name,
            phone,
            role: 'chauffeur',
            rating: 5,
            ratingCount: 0,
            createdAt: Date.now(),
            avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
            vehicle,
            isOnline: true,
            walletBalance: 0,
            position: { lat: 14.6937, lng: -17.4441, label: 'Médina' },
          };
          set((s) => ({ drivers: { ...s.drivers, [driver.id]: driver }, currentUser: driver }));
          return { ok: true };
        }
        const passenger: Passenger = {
          id: uid('passager'),
          name,
          phone,
          role: 'passager',
          rating: 5,
          ratingCount: 0,
          createdAt: Date.now(),
          avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
          walletBalance: 5000,
        };
        set((s) => ({ passengers: { ...s.passengers, [passenger.id]: passenger }, currentUser: passenger }));
        return { ok: true };
      },

      login: (phone, role) => {
        const state = get();
        if (role === 'admin') {
          if (phone !== 'admin') return { ok: false, error: 'Identifiant admin invalide.' };
          set({
            currentUser: {
              id: 'admin-1',
              name: 'Administrateur NOORDRIVE',
              phone: 'admin',
              role: 'admin',
              rating: 5,
              ratingCount: 0,
              createdAt: Date.now(),
              avatarColor: '#0e0e10',
            },
          });
          return { ok: true };
        }
        const user =
          role === 'chauffeur'
            ? Object.values(state.drivers).find((d) => d.phone === phone && !d.isBot)
            : Object.values(state.passengers).find((p) => p.phone === phone);
        if (!user) return { ok: false, error: 'Aucun compte trouvé avec ce numéro.' };
        set({ currentUser: user });
        return { ok: true };
      },

      logout: () => set({ currentUser: null }),

      createRequest: ({ type, pickup, dropoff, proposedPrice, packageInfo, intercityInfo }) => {
        const state = get();
        const passenger = state.currentUser as Passenger;
        const req: ServiceRequest = {
          id: uid('req'),
          type,
          passengerId: passenger.id,
          passengerName: passenger.name,
          pickup,
          dropoff,
          proposedPrice,
          status: 'recherche',
          offers: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
          packageInfo,
          intercityInfo,
        };
        set((s) => ({ requests: [req, ...s.requests] }));
        scheduleBotOffers(req.id, get, set);
        return req.id;
      },

      driverMakeOffer: (requestId, driverId, price, etaMin) => {
        set((s) => {
          const req = s.requests.find((r) => r.id === requestId);
          if (!req || req.status === 'termine' || req.status === 'annule') return s;
          const driver = s.drivers[driverId];
          if (!driver) return s;
          const offer: Offer = {
            id: uid('offer'),
            requestId,
            driverId,
            driverName: driver.name,
            driverRating: driver.rating,
            vehicle: `${driver.vehicle.marque} ${driver.vehicle.modele} · ${driver.vehicle.couleur}`,
            price,
            etaMin,
            status: 'en_attente',
            createdAt: Date.now(),
            isBot: !!driver.isBot,
          };
          return {
            requests: s.requests.map((r) =>
              r.id === requestId
                ? { ...r, offers: [...r.offers, offer], status: 'negociation', updatedAt: Date.now() }
                : r,
            ),
          };
        });
      },

      acceptOffer: (requestId, offerId) => {
        set((s) => {
          const req = s.requests.find((r) => r.id === requestId);
          if (!req) return s;
          const offer = req.offers.find((o) => o.id === offerId);
          if (!offer) return s;
          const driver = s.drivers[offer.driverId];
          return {
            requests: s.requests.map((r) =>
              r.id === requestId
                ? {
                    ...r,
                    status: 'attribue',
                    acceptedOfferId: offerId,
                    driverId: offer.driverId,
                    proposedPrice: offer.price,
                    driverPosition: driver?.position,
                    updatedAt: Date.now(),
                    offers: r.offers.map((o) =>
                      o.id === offerId ? { ...o, status: 'acceptee' } : { ...o, status: 'refusee' },
                    ),
                  }
                : r,
            ),
          };
        });
      },

      cancelRequest: (requestId) => {
        set((s) => ({
          requests: s.requests.map((r) => (r.id === requestId ? { ...r, status: 'annule', updatedAt: Date.now() } : r)),
        }));
      },

      tick: () => {
        set((s) => {
          let changed = false;
          const requests = s.requests.map((r) => {
            if (r.status !== 'attribue' && r.status !== 'en_cours') return r;
            if (!r.driverPosition || !r.driverId) return r;
            changed = true;
            const target = r.status === 'attribue' ? r.pickup : r.dropoff;
            const dist = distanceKm(r.driverPosition, target);
            const step = Math.min(1, 0.35 / Math.max(dist, 0.05));
            const newPos = moveToward(r.driverPosition, target, step);
            if (isClose(newPos, target)) {
              if (r.status === 'attribue') {
                return { ...r, driverPosition: r.pickup, status: 'en_cours' as const, updatedAt: Date.now() };
              }
              return { ...r, driverPosition: r.dropoff, status: 'termine' as const, updatedAt: Date.now() };
            }
            return { ...r, driverPosition: newPos };
          });

          if (!changed) return s;

          // settle payment when a request just completed this tick
          const drivers = { ...s.drivers };
          const passengers = { ...s.passengers };
          requests.forEach((r, i) => {
            const prev = s.requests[i];
            if (prev?.status === 'en_cours' && r.status === 'termine' && r.driverId) {
              const driver = drivers[r.driverId];
              if (driver) {
                const net = Math.round(r.proposedPrice * (1 - COMMISSION_RATE));
                drivers[r.driverId] = { ...driver, walletBalance: driver.walletBalance + net };
              }
              const passenger = passengers[r.passengerId];
              if (passenger) {
                passengers[r.passengerId] = {
                  ...passenger,
                  walletBalance: passenger.walletBalance - r.proposedPrice,
                };
              }
            }
          });

          return { requests, drivers, passengers };
        });
      },

      sendMessage: (requestId, text) => {
        const user = get().currentUser;
        if (!user) return;
        const msg: ChatMessage = {
          id: uid('msg'),
          requestId,
          senderId: user.id,
          senderName: user.name,
          text,
          createdAt: Date.now(),
        };
        set((s) => ({ messages: [...s.messages, msg] }));
      },

      rateRequest: (requestId, stars, target) => {
        set((s) => {
          const req = s.requests.find((r) => r.id === requestId);
          if (!req) return s;
          const requests = s.requests.map((r) =>
            r.id === requestId
              ? { ...r, [target === 'driver' ? 'ratingDriver' : 'ratingPassenger']: stars }
              : r,
          );
          if (stars <= 0) return { requests };
          if (target === 'driver' && req.driverId) {
            const driver = s.drivers[req.driverId];
            if (driver) {
              const newCount = driver.ratingCount + 1;
              const newRating = (driver.rating * driver.ratingCount + stars) / newCount;
              return {
                requests,
                drivers: {
                  ...s.drivers,
                  [req.driverId]: { ...driver, rating: Math.round(newRating * 10) / 10, ratingCount: newCount },
                },
              };
            }
          }
          if (target === 'passenger') {
            const passenger = s.passengers[req.passengerId];
            if (passenger) {
              const newCount = passenger.ratingCount + 1;
              const newRating = (passenger.rating * passenger.ratingCount + stars) / newCount;
              return {
                requests,
                passengers: {
                  ...s.passengers,
                  [req.passengerId]: { ...passenger, rating: Math.round(newRating * 10) / 10, ratingCount: newCount },
                },
              };
            }
          }
          return { requests };
        });
      },

      driverSetOnline: (driverId, isOnline) => {
        set((s) => ({ drivers: { ...s.drivers, [driverId]: { ...s.drivers[driverId], isOnline } } }));
      },

      requestLoan: (driverId, montant, motif, dureeMois) => {
        const driver = get().drivers[driverId];
        if (!driver) return;
        const tauxMensuel = 0.02;
        const mensualite = Math.round((montant * (1 + tauxMensuel * dureeMois)) / dureeMois);
        const loan: LoanRequest = {
          id: uid('loan'),
          driverId,
          driverName: driver.name,
          montant,
          motif,
          dureeMois,
          mensualite,
          status: 'en_attente',
          createdAt: Date.now(),
        };
        set((s) => ({ loans: [loan, ...s.loans] }));
      },

      setLoanStatus: (loanId, status) => {
        set((s) => {
          const loan = s.loans.find((l) => l.id === loanId);
          const drivers = { ...s.drivers };
          if (loan && status === 'approuve' && loan.status !== 'approuve') {
            const driver = drivers[loan.driverId];
            if (driver) drivers[loan.driverId] = { ...driver, walletBalance: driver.walletBalance + loan.montant };
          }
          return {
            loans: s.loans.map((l) => (l.id === loanId ? { ...l, status } : l)),
            drivers,
          };
        });
      },
    }),
    {
      name: 'noordrive-storage',
      partialize: (s) => ({
        currentUser: s.currentUser,
        passengers: s.passengers,
        drivers: s.drivers,
        requests: s.requests,
        messages: s.messages,
        loans: s.loans,
      }),
    },
  ),
);

function scheduleBotOffers(
  requestId: string,
  get: () => StoreState,
  set: (fn: (s: StoreState) => Partial<StoreState>) => void,
) {
  const state = get();
  const req = state.requests.find((r) => r.id === requestId);
  if (!req) return;
  const onlineBots = Object.values(state.drivers).filter((d) => d.isBot && d.isOnline);
  const shuffled = [...onlineBots].sort(() => Math.random() - 0.5);
  const nbOffers = Math.min(shuffled.length, 2 + Math.floor(Math.random() * 4));

  for (let i = 0; i < nbOffers; i++) {
    const driver = shuffled[i];
    const delay = 1200 + Math.random() * 4000 + i * 400;
    setTimeout(() => {
      const current = get().requests.find((r) => r.id === requestId);
      if (!current || current.status === 'termine' || current.status === 'annule' || current.status === 'attribue' || current.status === 'en_cours') {
        return;
      }
      const variance = 0.85 + Math.random() * 0.45;
      const price = Math.round((current.proposedPrice * variance) / 50) * 50;
      const etaMin = 2 + Math.floor(Math.random() * 10);
      const offer: Offer = {
        id: uid('offer'),
        requestId,
        driverId: driver.id,
        driverName: driver.name,
        driverRating: driver.rating,
        vehicle: `${driver.vehicle.marque} ${driver.vehicle.modele} · ${driver.vehicle.couleur}`,
        price,
        etaMin,
        status: 'en_attente',
        createdAt: Date.now(),
        isBot: true,
      };
      set((s) => ({
        requests: s.requests.map((r) =>
          r.id === requestId
            ? { ...r, offers: [...r.offers, offer], status: 'negociation', updatedAt: Date.now() }
            : r,
        ),
      }));
    }, delay);
  }
}

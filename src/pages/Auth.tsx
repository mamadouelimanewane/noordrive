import { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useStore } from '../store/useStore';
import type { Role } from '../types';

const VEHICULES = [
  ['Toyota', 'Corolla'],
  ['Hyundai', 'Accent'],
  ['Kia', 'Rio'],
  ['Dacia', 'Sandero'],
  ['Suzuki', 'Alto'],
];

export default function Auth() {
  const [params] = useSearchParams();
  const initialRole = (params.get('role') as Role) || 'passager';
  const [role, setRole] = useState<Role>(initialRole);
  const [mode, setMode] = useState<'connexion' | 'inscription'>('connexion');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [marque, setMarque] = useState(VEHICULES[0][0]);
  const [modele, setModele] = useState(VEHICULES[0][1]);
  const [plaque, setPlaque] = useState('');
  const [couleur, setCouleur] = useState('Blanche');
  const [error, setError] = useState('');

  const register = useStore((s) => s.register);
  const login = useStore((s) => s.login);
  const navigate = useNavigate();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (role === 'admin') {
      const res = login('admin', 'admin');
      if (!res.ok) return setError(res.error || 'Erreur');
      return navigate('/admin');
    }

    if (mode === 'connexion') {
      const res = login(phone, role);
      if (!res.ok) return setError(res.error || 'Erreur');
      navigate(role === 'passager' ? '/passager' : '/chauffeur');
      return;
    }

    const res = register(
      name,
      phone,
      role,
      role === 'chauffeur' ? { marque, modele, plaque: plaque || 'DK 1234 AB', couleur } : undefined,
    );
    if (!res.ok) return setError(res.error || 'Erreur');
    navigate(role === 'passager' ? '/passager' : '/chauffeur');
  }

  return (
    <div className="min-h-screen bg-[#f4f6f5] flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-8">
        <Link to="/" className="flex items-center gap-2 font-bold text-lg mb-6">
          <span className="text-noordrive-green">●</span> NOORDRIVE
        </Link>

        <div className="flex bg-gray-100 rounded-full p-1 mb-6">
          {(['passager', 'chauffeur', 'admin'] as Role[]).map((r) => (
            <button
              key={r}
              onClick={() => setRole(r)}
              className={`flex-1 py-2 text-sm font-medium rounded-full transition capitalize ${
                role === r ? 'bg-noordrive-black text-white' : 'text-gray-500'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {role !== 'admin' && (
          <div className="flex gap-4 mb-6 text-sm">
            <button
              onClick={() => setMode('connexion')}
              className={`font-medium pb-1 border-b-2 ${mode === 'connexion' ? 'border-noordrive-green text-noordrive-black' : 'border-transparent text-gray-400'}`}
            >
              Connexion
            </button>
            <button
              onClick={() => setMode('inscription')}
              className={`font-medium pb-1 border-b-2 ${mode === 'inscription' ? 'border-noordrive-green text-noordrive-black' : 'border-transparent text-gray-400'}`}
            >
              Inscription
            </button>
          </div>
        )}

        {role === 'admin' ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-sm text-gray-500">Accès administrateur de la plateforme NOORDRIVE.</p>
            <button type="submit" className="w-full bg-noordrive-black text-white py-3 rounded-full font-semibold">
              Entrer dans le dashboard admin
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'inscription' && (
              <div>
                <label className="text-xs font-medium text-gray-500">Nom complet</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 mt-1"
                  placeholder="Ex : Fatou Diop"
                />
              </div>
            )}
            <div>
              <label className="text-xs font-medium text-gray-500">Numéro de téléphone</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 mt-1"
                placeholder="77 123 45 67"
              />
            </div>

            {mode === 'inscription' && role === 'chauffeur' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500">Marque</label>
                  <select value={marque} onChange={(e) => setMarque(e.target.value)} className="w-full border rounded-lg px-3 py-2 mt-1">
                    {VEHICULES.map(([m]) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500">Modèle</label>
                  <input value={modele} onChange={(e) => setModele(e.target.value)} className="w-full border rounded-lg px-3 py-2 mt-1" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500">Plaque</label>
                  <input value={plaque} onChange={(e) => setPlaque(e.target.value)} placeholder="DK 1234 AB" className="w-full border rounded-lg px-3 py-2 mt-1" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500">Couleur</label>
                  <input value={couleur} onChange={(e) => setCouleur(e.target.value)} className="w-full border rounded-lg px-3 py-2 mt-1" />
                </div>
              </div>
            )}

            {error && <p className="text-noordrive-red text-sm">{error}</p>}

            <button type="submit" className="w-full bg-noordrive-green hover:bg-noordrive-green-dark transition text-white py-3 rounded-full font-semibold">
              {mode === 'connexion' ? 'Se connecter' : "S'inscrire"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

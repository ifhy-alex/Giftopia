import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageShell } from '../components/PageShell';
import type { MeResponse } from '../types';
import { ParticipantView, type WishFeedback } from './ParticipantPage';

const DEMO_DATA: MeResponse = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Andrea',
  wish: '',
  wishImages: [],
  wishUpdatedAt: null,
  budgetMin: 10000,
  budgetMax: 15000,
  currency: 'CRC',
  eventDate: '2026-12-24',
  eventLabel: 'Intercambio de Navidad',
  drawn: true,
  drawnAt: new Date().toISOString(),
  possibleRecipients: [
    'Elida',
    'Álvaro',
    'Kattia',
    'Alexander',
    'Ericka',
    'Daniel',
    'Karen',
    'Leo',
    'Mauricio',
    'Sebastián',
  ],
  recipient: {
    name: 'Sebastián',
    wish: 'Un termo para el café o algo de https://www.amazon.com/dp/B08N5WRWNW y chocolates oscuros',
    wishImages: [],
    wishUpdatedAt: new Date().toISOString(),
  },
};

export function DemoPage() {
  const [wish, setWish] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<WishFeedback | null>(null);

  const handleSave = () => {
    setSaving(true);
    setFeedback(null);
    window.setTimeout(() => {
      setSaving(false);
      setFeedback({ type: 'success', text: '¡Listo! Así se vería tu deseo guardado (demo).' });
    }, 450);
  };

  return (
    <PageShell subtitle="vista de ejemplo">
      <div className="mx-auto max-w-xl px-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-ink bg-mustard px-4 py-2.5 text-coal shadow-brut-sm">
          <p className="text-xs font-bold">Datos de ejemplo: así se vive la ruta /yo.</p>
          <Link to="/admin" className="font-mono text-[11px] font-bold uppercase underline">
            volver al panel
          </Link>
        </div>
      </div>
      <ParticipantView
        data={DEMO_DATA}
        wish={wish}
        onWishChange={(v) => {
          setWish(v);
          setFeedback(null);
        }}
        onSaveWish={handleSave}
        saving={saving}
        feedback={feedback}
        recipientWishChanged
      />
    </PageShell>
  );
}

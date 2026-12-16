// Pintu masuk aplikasi: belum masuk → layar Masuk; PIN terpasang dan terkunci → layar PIN;
// baru masuk dan belum ada PIN → tawaran pasang PIN; selain itu → aplikasi.
import { LoaderCircle } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { useHasPin, useSession, useSignInReason, useUnlocked } from '@/data';
import { LoginPage } from '@/pages/auth/login';
import { PinOfferPage, PinUnlockPage } from '@/pages/auth/pin-pages';

export function AuthGate({ children }: { children: ReactNode }) {
  const session = useSession();
  const hasPin = useHasPin();
  const unlocked = useUnlocked();
  const reason = useSignInReason();
  const [offerPin, setOfferPin] = useState(false);

  if (session === undefined || hasPin === undefined) {
    return (
      <div role="status" className="flex min-h-dvh items-center justify-center gap-3 text-lg">
        <LoaderCircle aria-hidden="true" className="size-6 animate-spin" />
        Membuka data di HP…
      </div>
    );
  }
  if (session === null) {
    return (
      <LoginPage
        notice={
          reason ? (
            <p
              role="status"
              className="rounded-lg border-(length:--bw) border-alarm bg-card p-3 font-semibold"
            >
              {reason}
            </p>
          ) : undefined
        }
        onSignedIn={() => {
          setOfferPin(true);
        }}
      />
    );
  }
  if (hasPin && !unlocked) return <PinUnlockPage />;
  if (offerPin && !hasPin) {
    return (
      <PinOfferPage
        onFinish={() => {
          setOfferPin(false);
        }}
      />
    );
  }
  return children;
}

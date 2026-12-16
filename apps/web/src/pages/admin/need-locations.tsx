// Keadaan kosong untuk form Tambah peternak/pengguna: belum ada desa/kelompok → ke halaman Wilayah.
import { Link } from '@tanstack/react-router';
import { MapPin } from 'lucide-react';
import type { ReactNode } from 'react';

import { EmptyState } from '@/components/empty-state';
import { Button } from '@/components/ui/button';

/** Keadaan kosong untuk form lain: belum ada desa/kelompok → arahkan ke halaman Wilayah. */
export function NeedLocations({
  what,
  children,
}: {
  what: 'desa' | 'kelompok';
  children: ReactNode;
}) {
  return (
    <EmptyState
      icon={MapPin}
      title={`Belum ada ${what}`}
      action={
        <Button asChild size="lg">
          <Link to="/wilayah">
            <MapPin aria-hidden="true" />
            Buka Wilayah
          </Link>
        </Button>
      }
    >
      {children}
    </EmptyState>
  );
}

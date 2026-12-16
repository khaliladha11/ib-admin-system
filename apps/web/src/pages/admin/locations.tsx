// Halaman Wilayah (admin): daftar bertingkat dinas → kelompok → desa, tambah/ubah nama dan kode,
// hapus bila tidak dipakai. Ditulis ke HP dulu lalu dikirim lewat outbox (bisa tanpa sinyal).
import { LOCATION_LEVEL_LABEL, type LocationLevel } from '@ib/shared';
import { Link } from '@tanstack/react-router';
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';

import { EmptyState } from '@/components/empty-state';
import { ErrorMessage } from '@/components/error-message';
import { ListSkeleton } from '@/components/skeletons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useFarmers, useRepo, useUsers } from '@/data';
import { cn } from '@/lib/utils';

import { buildLocationTree, countLevels, usageText, type LocationNode } from './locations-model';
import { useAdminScope } from './scope';

type Editing =
  { mode: 'add'; parentId: string; level: LocationLevel } | { mode: 'edit'; id: string } | null;

const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function LocationsPage() {
  const scope = useAdminScope();
  const farmers = useFarmers();
  const users = useUsers();
  const [editing, setEditing] = useState<Editing>(null);
  if (!scope || !farmers || !users) return <ListSkeleton label="Memuat wilayah…" />;
  const tree = buildLocationTree({
    rootId: scope.session.user.locationId,
    role: scope.session.user.role,
    locations: scope.locations,
    farmers,
    users,
  });
  if (!tree) {
    return (
      <EmptyState icon={MapPin} title="Wilayah Anda tidak ditemukan">
        Akun Anda belum terhubung ke wilayah. Minta admin dinas memeriksa akun Anda.
      </EmptyState>
    );
  }
  const counts = countLevels(tree);
  const rootChild = tree.addChild;
  const isAgencyRoot = tree.location.level === 'agency';
  const ctx = { editing, setEditing };

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p className="text-muted-foreground">
        Peternak dicatat per <strong>desa</strong>, dan setiap desa berada di bawah satu{' '}
        <strong>kelompok</strong> (KTT). Petugas dan admin kelompok bekerja di kelompoknya.
      </p>
      <section className="surface flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-muted-foreground uppercase">
              {LOCATION_LEVEL_LABEL[tree.location.level]}
            </p>
            <h2 className="text-xl font-bold">{tree.location.name}</h2>
          </div>
          {rootChild && !isAdding(editing, tree.location.id) && (
            <Button
              size="lg"
              onClick={() => {
                setEditing({ mode: 'add', parentId: tree.location.id, level: rootChild });
              }}
            >
              <Plus aria-hidden="true" />
              Tambah {LOCATION_LEVEL_LABEL[rootChild]}
            </Button>
          )}
        </div>
        {isAdding(editing, tree.location.id) && editing?.mode === 'add' && (
          <LocationForm
            key="add-root"
            parentId={tree.location.id}
            level={editing.level}
            onDone={() => {
              setEditing(null);
            }}
          />
        )}
        {isAgencyRoot && counts.group === 0 && !isAdding(editing, tree.location.id) && (
          <EmptyState icon={MapPin} title="Belum ada kelompok">
            Langkah pertama: tambah kelompok (KTT), lalu tambah desa di dalamnya. Setelah itu
            peternak dan petugas bisa ditambahkan.
          </EmptyState>
        )}
        {!isAgencyRoot && counts.village === 0 && !isAdding(editing, tree.location.id) && (
          <EmptyState icon={MapPin} title="Belum ada desa">
            Tambah desa di kelompok ini agar peternaknya bisa dicatat.
          </EmptyState>
        )}
        {tree.children.length > 0 && (
          <ul className="flex flex-col gap-3">
            {tree.children.map((n) => (
              <li key={n.location.id}>
                <LocationCard node={n} {...ctx} />
              </li>
            ))}
          </ul>
        )}
      </section>
      {counts.village > 0 && (
        <div className="flex flex-col gap-3">
          <p className="text-muted-foreground">Desa sudah siap. Lanjutkan dengan:</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button asChild variant="outline">
              <Link to="/peternak/baru">Tambah peternak</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/pengguna/baru">Tambah pengguna</Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function isAdding(editing: Editing, parentId: string) {
  return editing?.mode === 'add' && editing.parentId === parentId;
}

function LocationCard({
  node,
  editing,
  setEditing,
}: {
  node: LocationNode;
  editing: Editing;
  setEditing: (e: Editing) => void;
}) {
  const { location } = node;
  const label = LOCATION_LEVEL_LABEL[location.level];
  const isGroup = location.level === 'group';
  const isEditing = editing?.mode === 'edit' && editing.id === location.id;
  const childLevel = node.addChild;
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-xl border-(length:--bw) p-3',
        isGroup ? 'bg-paper' : 'bg-secondary/40',
      )}
    >
      {isEditing ? (
        <LocationForm
          key={`edit-${location.id}`}
          location={node}
          onDone={() => {
            setEditing(null);
          }}
        />
      ) : (
        <LocationRow
          node={node}
          label={label}
          onEdit={() => {
            setEditing({ mode: 'edit', id: location.id });
          }}
        />
      )}
      {node.children.length > 0 && (
        <ul className="flex flex-col gap-2 pl-3 sm:pl-5">
          {node.children.map((c) => (
            <li key={c.location.id}>
              <LocationCard node={c} editing={editing} setEditing={setEditing} />
            </li>
          ))}
        </ul>
      )}
      {childLevel &&
        (isAdding(editing, location.id) && editing?.mode === 'add' ? (
          <div className="pl-3 sm:pl-5">
            <LocationForm
              key={`add-${location.id}`}
              parentId={location.id}
              level={editing.level}
              onDone={() => {
                setEditing(null);
              }}
            />
          </div>
        ) : (
          <Button
            variant="outline"
            className="self-start"
            onClick={() => {
              setEditing({ mode: 'add', parentId: location.id, level: childLevel });
            }}
          >
            <Plus aria-hidden="true" />
            Tambah {LOCATION_LEVEL_LABEL[childLevel]} di {location.name}
          </Button>
        ))}
      {isGroup && node.children.length === 0 && !isAdding(editing, location.id) && (
        <p className="text-muted-foreground">Belum ada desa di kelompok ini.</p>
      )}
    </div>
  );
}

function LocationRow({
  node,
  label,
  onEdit,
}: {
  node: LocationNode;
  label: string;
  onEdit: () => void;
}) {
  const repo = useRepo();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const { location } = node;

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await repo.deleteLocation(location.id);
    } catch (err) {
      setError(err);
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-muted-foreground">
            {capitalize(label)}
            {location.code ? ` · ${location.code}` : ''}
          </p>
          <h3 className="text-lg font-bold">{location.name}</h3>
          <p className="text-muted-foreground">{usageText(node)}</p>
        </div>
        {node.canEdit && (
          <div className="flex flex-wrap gap-1">
            <Button variant="ghost" onClick={onEdit} aria-label={`Ubah ${location.name}`}>
              <Pencil aria-hidden="true" />
              Ubah
            </Button>
            <Button
              variant="ghost"
              disabled={node.deleteBlocker !== null || busy}
              aria-label={`Hapus ${location.name}`}
              aria-describedby={node.deleteBlocker ? `why-${location.id}` : undefined}
              onClick={() => {
                setConfirm(true);
              }}
            >
              <Trash2 aria-hidden="true" />
              Hapus
            </Button>
          </div>
        )}
      </div>
      {node.canEdit && node.deleteBlocker && (
        <p id={`why-${location.id}`} className="text-sm text-muted-foreground">
          Tidak bisa dihapus: {node.deleteBlocker}
        </p>
      )}
      {confirm && (
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Konfirmasi hapus"
        >
          <span className="font-semibold">Hapus {location.name}?</span>
          <Button variant="destructive" disabled={busy} onClick={() => void remove()}>
            Ya, hapus
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setConfirm(false);
            }}
          >
            Batal
          </Button>
        </div>
      )}
      {error !== null && <ErrorMessage error={error} />}
    </div>
  );
}

function LocationForm(
  props:
    | { location: LocationNode; onDone: () => void; parentId?: never; level?: never }
    | { location?: never; parentId: string; level: LocationLevel; onDone: () => void },
) {
  const repo = useRepo();
  const id = useId();
  const existing = props.location?.location;
  const level = existing?.level ?? props.level ?? 'village';
  const label = LOCATION_LEVEL_LABEL[level];
  const [name, setName] = useState(existing?.name ?? '');
  const [code, setCode] = useState(existing?.code ?? '');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      if (existing) {
        await repo.updateLocation(existing.id, { name, code: code.trim() || null });
      } else if (props.parentId) {
        await repo.createLocation({
          parentId: props.parentId,
          level: level === 'group' ? 'group' : 'village',
          name,
          code: code.trim() || null,
        });
      }
      props.onDone();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      noValidate
      aria-label={existing ? `Ubah ${existing.name}` : `Tambah ${label}`}
      className="flex flex-col gap-3 rounded-xl bg-secondary p-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-name`}>Nama {label}</Label>
          <Input
            id={`${id}-name`}
            value={name}
            autoFocus
            placeholder={level === 'group' ? 'mis. KTT Sumber Rejeki' : 'mis. Desa Sukamaju'}
            onChange={(e) => {
              setName(e.target.value);
            }}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-code`}>Kode (boleh kosong)</Label>
          <Input
            id={`${id}-code`}
            value={code}
            autoCapitalize="characters"
            onChange={(e) => {
              setCode(e.target.value);
            }}
          />
        </div>
      </div>
      {error !== null && <ErrorMessage error={error} />}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={busy}>
          {existing ? 'Simpan perubahan' : `Simpan ${label}`}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={props.onDone}>
          Batal
        </Button>
      </div>
    </form>
  );
}

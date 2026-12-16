// Ganti password akun sendiri (semua peran). ONLINE-ONLY: password lama diperiksa server.
// Sesudah berhasil, sesi di HP/peramban lain berakhir; HP ini tetap masuk dan PIN-nya tetap.
import {
  checkPasswordChange,
  MIN_PASSWORD_LENGTH,
  type ChangePasswordErrors,
  type ChangePasswordForm,
} from '@ib/shared';
import { Link } from '@tanstack/react-router';
import { CircleCheck, CloudOff, Eye, EyeOff } from 'lucide-react';
import { useId, useState } from 'react';

import { ErrorMessage } from '@/components/error-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Panel } from '@/components/ui/panel';
import { ApiRequestError, changePassword, NetworkError, useDataLayer, useHasPin } from '@/data';
import { useOnline } from '@/hooks/use-online';
import { errorIdOf, fieldA11y } from '@/lib/a11y';

const EMPTY: ChangePasswordForm = { currentPassword: '', newPassword: '', repeatPassword: '' };

const OFFLINE_TEXT =
  'Ganti password butuh sambungan ke server pos IB, karena password lama diperiksa di sana. Sambungkan HP ke internet atau Wi-Fi pos, lalu coba lagi.';

const FIELDS: { key: keyof ChangePasswordForm; label: string; autoComplete: string }[] = [
  { key: 'currentPassword', label: 'Password lama', autoComplete: 'current-password' },
  {
    key: 'newPassword',
    label: `Password baru (minimal ${String(MIN_PASSWORD_LENGTH)} karakter)`,
    autoComplete: 'new-password',
  },
  { key: 'repeatPassword', label: 'Ulangi password baru', autoComplete: 'new-password' },
];

/** Pesan per isian dari jawaban server (mis. "Password lama salah."). */
function serverFieldErrors(err: ApiRequestError): ChangePasswordErrors | null {
  const fields = (err.details as { fieldErrors?: Record<string, string[] | undefined> } | undefined)
    ?.fieldErrors;
  if (err.status !== 400 || !fields) return null;
  const out: ChangePasswordErrors = {};
  for (const key of ['currentPassword', 'newPassword'] as const) {
    const first = fields[key]?.[0];
    if (first) out[key] = first;
  }
  return Object.keys(out).length > 0 ? out : null;
}

export function ChangePasswordPage() {
  const { api } = useDataLayer();
  const online = useOnline();
  const hasPin = useHasPin();
  const id = useId();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<ChangePasswordErrors>({});
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [done, setDone] = useState<{ endedSessions: number } | null>(null);

  async function submit() {
    const found = checkPasswordChange(form);
    setErrors(found);
    setError(null);
    setOffline(false);
    if (Object.keys(found).length > 0) return;
    if (!online) {
      setOffline(true);
      return;
    }
    setBusy(true);
    try {
      const result = await changePassword(api, {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      setForm(EMPTY);
      setDone(result);
    } catch (err) {
      const fields = err instanceof ApiRequestError ? serverFieldErrors(err) : null;
      if (fields) setErrors(fields);
      else if (err instanceof NetworkError) setOffline(true);
      else setError(err);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="flex flex-col gap-5">
        <Panel>
          <p role="status" className="flex items-start gap-3 text-lg font-semibold">
            <CircleCheck aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
            Password sudah diganti.
          </p>
          <ul className="flex list-disc flex-col gap-1 pl-6">
            <li>Mulai sekarang, masuk dengan password baru.</li>
            <li>
              {done.endedSessions > 0
                ? `${String(done.endedSessions)} sesi di HP atau komputer lain sudah dikeluarkan. Di sana perlu masuk lagi dengan password baru; PIN di perangkat itu tidak berlaku lagi.`
                : 'Tidak ada HP atau komputer lain yang sedang masuk dengan akun ini.'}
            </li>
            {hasPin && <li>PIN di HP ini tetap berlaku.</li>}
          </ul>
        </Panel>
        <Button asChild size="lg" className="self-start">
          <Link to="/lainnya">Kembali ke Lainnya</Link>
        </Button>
      </div>
    );
  }

  const showOffline = offline || !online;
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <p className="text-muted-foreground">
        Ganti password awal dari admin dengan password yang hanya Anda ketahui. Setelah diganti, HP
        atau komputer lain yang masuk dengan akun ini harus masuk lagi.
      </p>
      {showOffline && (
        <div
          role="status"
          className="flex gap-3 rounded-lg border-(length:--bw) border-l-[6px] border-soil bg-card p-4"
        >
          <CloudOff aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-soil" />
          <div className="flex flex-col gap-1">
            <p className="font-semibold">Tidak ada sambungan ke server</p>
            <p>{OFFLINE_TEXT}</p>
          </div>
        </div>
      )}
      {FIELDS.map(({ key, label, autoComplete }) => {
        const fieldId = `${id}-${key}`;
        const message = errors[key];
        return (
          <div key={key} className="flex flex-col gap-1.5">
            <Label htmlFor={fieldId}>{label}</Label>
            <Input
              id={fieldId}
              type={show ? 'text' : 'password'}
              autoComplete={autoComplete}
              value={form[key]}
              onChange={(e) => {
                setForm((f) => ({ ...f, [key]: e.target.value }));
              }}
              {...fieldA11y(fieldId, message)}
            />
            {message && (
              <p id={errorIdOf(fieldId)} role="alert" className="font-semibold text-alarm">
                {message}
              </p>
            )}
          </div>
        );
      })}
      <Button
        type="button"
        variant="ghost"
        className="self-start"
        aria-pressed={show}
        onClick={() => {
          setShow((s) => !s);
        }}
      >
        {show ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        {show ? 'Sembunyikan password' : 'Tampilkan password'}
      </Button>
      {error !== null && <ErrorMessage error={error} />}
      <Button type="submit" size="lg" disabled={busy || !online} className="self-start">
        {busy ? 'Memeriksa…' : 'Ganti password'}
      </Button>
    </form>
  );
}

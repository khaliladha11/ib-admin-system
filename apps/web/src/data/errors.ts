// Error dari lapisan data lokal. Pesannya siap ditampilkan ke pengguna (Bahasa Indonesia).
import { friendlyIssues, type ValidationIssue } from '@ib/shared';

/** Data tidak valid, atau melanggar aturan yang sama dengan server (setara 400/403/404/422). */
export class LocalValidationError extends Error {
  override readonly name = 'LocalValidationError';
  constructor(
    message: string,
    readonly issues: string[] = [message],
  ) {
    super(message);
  }
}

/** Ada peringatan; ulangi dengan `confirmWarnings: true` bila data sudah benar (setara 409 server). */
export class WarningsNeedConfirmation extends Error {
  override readonly name = 'WarningsNeedConfirmation';
  constructor(readonly warnings: string[]) {
    super('Periksa peringatan, lalu simpan lagi bila data sudah benar.');
  }
}

/** Belum ada sesi tersimpan di perangkat ini. */
export class NotSignedInError extends Error {
  override readonly name = 'NotSignedInError';
  constructor() {
    super('Silakan masuk terlebih dahulu.');
  }
}

/** Ubah issue Zod menjadi LocalValidationError dengan kalimat Bahasa Indonesia per isian. */
export function fromZodIssues(issues: readonly ValidationIssue[]) {
  const messages = friendlyIssues(issues);
  return new LocalValidationError(messages.join(' '), messages);
}

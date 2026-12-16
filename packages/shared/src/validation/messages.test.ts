import { z } from 'zod';
import { describe, expect, it } from 'vitest';

import { farmerSchema, locationCreateSchema, userSchema } from '../schemas';
import { friendlyIssues } from './messages';

const messagesOf = (schema: z.ZodType, value: unknown) => {
  const result = schema.safeParse(value);
  if (result.success) throw new Error('harus gagal');
  return friendlyIssues(result.error.issues);
};

const ENGLISH = /Invalid|expected|received|Too small|Too big|[a-z]+Id\b/;

describe('friendlyIssues', () => {
  it('locationId kosong menjadi "Pilih desa atau wilayah." (bukan "locationId: Invalid UUID")', () => {
    const schema = z.object(farmerSchema.pick({ locationId: true, name: true }).shape);
    expect(messagesOf(schema, { locationId: '', name: 'Pak Budi' })).toEqual([
      'Pilih desa atau wilayah.',
    ]);
    expect(messagesOf(schema, { name: 'Pak Budi' })).toEqual(['Pilih desa atau wilayah.']);
  });

  it('wajib diisi, panjang maksimal, email, pilihan dari daftar', () => {
    const schema = z.object({
      name: z.string().trim().min(1).max(5),
      email: z.email(),
      role: z.enum(['farmer', 'inseminator']),
      code: z.string().min(3),
    });
    expect(messagesOf(schema, { name: '', email: 'x', role: 'raja', code: 'a' })).toEqual([
      'Nama wajib diisi.',
      'Format email belum benar, contoh: nama@contoh.id.',
      'Pilih peran dari daftar.',
      'Kode minimal 3 karakter.',
    ]);
    expect(
      messagesOf(schema, { name: 'Panjang sekali', email: 'a@b.id', role: 'farmer', code: 'abc' }),
    ).toEqual(['Nama maksimal 5 karakter.']);
    expect(messagesOf(schema, { email: 'a@b.id', role: 'farmer', code: 'abc' })).toEqual([
      'Nama wajib diisi.',
    ]);
  });

  it('pesan yang sudah Bahasa Indonesia dari skema dipakai apa adanya', () => {
    const schema = z.object(farmerSchema.pick({ phone: true }).shape);
    expect(messagesOf(schema, { phone: '08-12' })).toEqual([
      'Nomor HP hanya berisi angka (boleh diawali +)',
    ]);
  });

  it('skema wilayah dan pengguna tidak membocorkan pesan teknis', () => {
    for (const msg of [
      ...messagesOf(locationCreateSchema, { parentId: 'x', level: 'agency', name: '' }),
      ...messagesOf(userSchema, {}),
    ]) {
      expect(msg).not.toMatch(ENGLISH);
    }
  });
});

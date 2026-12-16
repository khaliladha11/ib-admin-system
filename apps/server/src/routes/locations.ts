// Wilayah (kelompok & desa): admin dinas mengelola kelompok + desa di dinasnya, admin kelompok
// mengelola desa di kelompoknya. Dinas dibuat saat pemasangan (bootstrap). Ditulis lewat outbox HP
// (kind location.*), jadi setiap route aman dikirim ulang.
import { createRoute, z, type OpenAPIHono } from '@hono/zod-openapi';
import {
  locationCreateSchema,
  locationDeleteBlocker,
  locationPatchSchema,
  locationSchema,
  manageableLevels,
  validateLocationPlacement,
  type LocationLevel,
} from '@ib/shared';
import { and, asc, eq, isNull } from 'drizzle-orm';

import type { Scope } from '../auth/scope';
import { countRows, type Db } from '../db/client';
import { farmers, locations, users } from '../db/schema';
import { ApiError, conflict, errorResponses, forbidden, notFound } from '../http/errors';
import type { AppEnv } from '../http/env';
import { idParamSchema, jsonBody, jsonContent, listOf } from '../http/schemas';
import { assertNewId, audit, changedFields, newRow, scopeOf, type AppContext } from './helpers';

const locationDtoSchema = z.object(locationSchema.shape).openapi('Location');
const createSchema = z.object(locationCreateSchema.shape).openapi('CreateLocation');
const patchSchema = z.object(locationPatchSchema.shape).openapi('UpdateLocation');

const tags = ['Wilayah'];
const security = [{ cookieAuth: [] }];

type LocationRow = typeof locations.$inferSelect;

function allLocations(db: Db) {
  return db.select().from(locations).all();
}

/** Lokasi dalam cakupan pengguna (selain itu 404, agar tidak bocor). */
function loadLocation(c: AppContext, scope: Scope, id: string): LocationRow {
  const row = c.var.db
    .select()
    .from(locations)
    .where(and(eq(locations.id, id), isNull(locations.deletedAt)))
    .get();
  if (!row || !scope.locationIds.has(row.id)) throw notFound('Wilayah');
  return row;
}

function requireManage(scope: Scope, level: LocationLevel) {
  if (!manageableLevels(scope.user.role).includes(level)) {
    throw forbidden(
      scope.user.role === 'group_admin'
        ? 'Admin kelompok hanya bisa mengelola desa di kelompoknya.'
        : 'Hanya admin dinas atau admin kelompok yang bisa mengelola wilayah.',
    );
  }
}

const invalid = (messages: string[]) =>
  new ApiError(400, 'VALIDATION_ERROR', messages.join(' '), { messages });

/** Jumlah data aktif yang masih memakai lokasi. */
function usageOf(db: Db, id: string) {
  return {
    farmers: countRows(db, farmers, and(eq(farmers.locationId, id), isNull(farmers.deletedAt))),
    users: countRows(db, users, and(eq(users.locationId, id), isNull(users.deletedAt))),
    children: countRows(
      db,
      locations,
      and(eq(locations.parentId, id), isNull(locations.deletedAt)),
    ),
  };
}

export function registerLocationRoutes(app: OpenAPIHono<AppEnv>) {
  app.openapi(
    createRoute({
      method: 'get',
      path: '/api/locations',
      tags,
      security,
      summary: 'Daftar wilayah dalam cakupan pengguna',
      responses: {
        200: jsonContent(listOf(locationDtoSchema), 'Daftar wilayah'),
        401: errorResponses[401],
      },
    }),
    (c) => {
      const scope = scopeOf(c);
      const items = c.var.db
        .select()
        .from(locations)
        .where(isNull(locations.deletedAt))
        .orderBy(asc(locations.name))
        .all()
        .filter((l) => scope.locationIds.has(l.id));
      return c.json({ items }, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/api/locations',
      tags,
      security,
      summary: 'Tambah kelompok (admin dinas) atau desa (admin dinas/kelompok)',
      request: jsonBody(createSchema),
      responses: { 201: jsonContent(locationDtoSchema, 'Wilayah dibuat'), ...errorResponses },
    }),
    (c) => {
      const scope = scopeOf(c);
      const body = c.req.valid('json');
      requireManage(scope, body.level);
      const db = c.var.db;
      if (body.id) {
        assertNewId(
          !!db.select({ id: locations.id }).from(locations).where(eq(locations.id, body.id)).get(),
        );
      }
      if (!scope.locationIds.has(body.parentId)) {
        throw forbidden('Wilayah induk di luar wilayah Anda.');
      }
      const errors = validateLocationPlacement(
        { parentId: body.parentId, level: body.level, name: body.name, code: body.code },
        allLocations(db),
      );
      if (errors.length > 0) throw invalid(errors);
      const row: LocationRow = {
        ...newRow(c, body.id),
        parentId: body.parentId,
        level: body.level,
        name: body.name.trim().replace(/\s+/g, ' '),
        code: body.code,
      };
      db.transaction((tx) => {
        tx.insert(locations).values(row).run();
        audit(c, tx, {
          tableName: 'locations',
          rowId: row.id,
          action: 'insert',
          before: null,
          after: { name: row.name, level: row.level, parentId: row.parentId, code: row.code },
        });
      });
      return c.json(row, 201);
    },
  );

  app.openapi(
    createRoute({
      method: 'patch',
      path: '/api/locations/{id}',
      tags,
      security,
      summary: 'Ubah nama/kode wilayah (tingkat dan induk tetap)',
      request: { params: idParamSchema, ...jsonBody(patchSchema) },
      responses: { 200: jsonContent(locationDtoSchema, 'Wilayah diperbarui'), ...errorResponses },
    }),
    (c) => {
      const scope = scopeOf(c);
      const current = loadLocation(c, scope, c.req.valid('param').id);
      requireManage(scope, current.level);
      const patch = c.req.valid('json');
      const next = {
        name: patch.name !== undefined ? patch.name.trim().replace(/\s+/g, ' ') : current.name,
        code: patch.code !== undefined ? patch.code : current.code,
      };
      const errors = validateLocationPlacement(
        { id: current.id, parentId: current.parentId, level: current.level, ...next },
        allLocations(c.var.db),
      );
      if (errors.length > 0) throw invalid(errors);
      const diff = changedFields({ name: current.name, code: current.code }, next);
      if (!diff.changed) return c.json(current, 200);
      const time = c.var.now();
      const updated: LocationRow = {
        ...current,
        ...next,
        updatedAt: time,
        deviceId: c.var.deviceId,
      };
      c.var.db.transaction((tx) => {
        tx.update(locations)
          .set({ ...next, updatedAt: time, deviceId: c.var.deviceId })
          .where(eq(locations.id, current.id))
          .run();
        audit(c, tx, {
          tableName: 'locations',
          rowId: current.id,
          action: 'update',
          before: diff.before,
          after: diff.after,
        });
      });
      return c.json(updated, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/api/locations/{id}/delete',
      tags,
      security,
      summary: 'Hapus wilayah (soft delete; ditolak bila masih dipakai)',
      request: { params: idParamSchema },
      responses: { 200: jsonContent(locationDtoSchema, 'Wilayah dihapus'), ...errorResponses },
    }),
    (c) => {
      const scope = scopeOf(c);
      const id = c.req.valid('param').id;
      const db = c.var.db;
      // Kiriman ulang dari outbox: lokasi yang sudah dihapus dijawab 200.
      const existing = db.select().from(locations).where(eq(locations.id, id)).get();
      if (
        existing?.deletedAt != null &&
        manageableLevels(scope.user.role).includes(existing.level)
      ) {
        return c.json(existing, 200);
      }
      const current = loadLocation(c, scope, id);
      requireManage(scope, current.level);
      const blocker = locationDeleteBlocker(usageOf(db, current.id), current.level);
      if (blocker) throw conflict(blocker);
      const time = c.var.now();
      const deleted: LocationRow = {
        ...current,
        deletedAt: time,
        updatedAt: time,
        deviceId: c.var.deviceId,
      };
      db.transaction((tx) => {
        tx.update(locations)
          .set({ deletedAt: time, updatedAt: time, deviceId: c.var.deviceId })
          .where(eq(locations.id, current.id))
          .run();
        audit(c, tx, {
          tableName: 'locations',
          rowId: current.id,
          action: 'delete',
          before: { name: current.name, level: current.level },
          after: null,
        });
      });
      return c.json(deleted, 200);
    },
  );
}

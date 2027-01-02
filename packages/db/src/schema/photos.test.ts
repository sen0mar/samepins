import { useTestDatabase } from '@samepins/test-utils';
import { describe, expect, it } from 'vitest';
import { addPhoto } from '../../test/guides';
import { addProfile, insertOf } from '../../test/people';
import { ROLES } from '../roles';

const database = useTestDatabase();

const photoRow = async <Row extends object>(id: string) => {
  const [row] = await database.query<Row>(
    ROLES.app,
    'SELECT phash_q1, phash_q2, phash_q3, phash_q4 FROM app.photos WHERE id = $1',
    [id],
  );

  return row;
};

describe('the fingerprint of a photo', () => {
  it.each([
    ['0x0001000200030004', [1, 2, 3, 4]],
    ['0xffff800000000001', [0xffff, 0x8000, 0, 1]],
  ])('%s is cut in 4 parts, which the database fills in', async (bits, [q1, q2, q3, q4]) => {
    const phash = BigInt.asIntN(64, BigInt(bits)).toString();
    const id = await addPhoto(database, await addProfile(database), { phash });

    expect(await photoRow(id)).toEqual({ phash_q1: q1, phash_q2: q2, phash_q3: q3, phash_q4: q4 });
  });
});

describe('what the app may do with photos', () => {
  const addAsApp = async () => {
    const ownerId = await addProfile(database);
    const [sql, params] = insertOf('app.photos', { owner_id: ownerId, purpose: 'guide' });
    const [row] = await database.query<{ id: string }>(ROLES.app, `${sql} RETURNING id`, params);

    return { id: row?.id ?? '', ownerId };
  };

  it('is adding one, saying how it went, and deleting it', async () => {
    const { id } = await addAsApp();

    await database.query(
      ROLES.app,
      `UPDATE app.photos SET status = 'ready', width = 1600, height = 1200, bytes = 1, phash = 1,
         has_camera_exif = true, blur_data = 'x', gps_suggestion = 'SRID=4326;POINT(-9 38)',
         ready_at = now(), updated_at = now() WHERE id = $1`,
      [id],
    );
    await database.query(ROLES.app, 'DELETE FROM app.photos WHERE id = $1', [id]);

    expect(await photoRow(id)).toBeUndefined();
  });

  it.each(['owner_id', 'purpose', 'created_at'])('is never changing its %s', async (column) => {
    const { id } = await addAsApp();

    await expect(
      database.query(ROLES.app, `UPDATE app.photos SET ${column} = ${column} WHERE id = $1`, [id]),
    ).rejects.toThrow(/permission denied/);
  });
});

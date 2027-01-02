import type { Tx } from '@samepins/db';
import { sql } from 'drizzle-orm';

/**
 * Copies a version, whole, into a new draft of the same guide. In SQL, because a long guide has too
 * many stops to send back and forth. A new column must be added here too: the test compares all.
 */
export async function copyVersion(tx: Tx, versionId: string): Promise<void> {
  const { rows } = await tx.execute<{ id: string }>(sql`
    INSERT INTO app.guide_versions (guide_id, seller_id, number, title, summary, general_tips,
      budget_tips, cover_photo_id, countries, travel_month, travel_year, length_days, styles,
      budget_amount_minor, budget_currency, budget_eur_cents, fx_rate_date)
    SELECT guide_id, seller_id,
      (SELECT max(number) + 1 FROM app.guide_versions WHERE guide_id = live.guide_id),
      title, summary, general_tips, budget_tips, cover_photo_id, countries, travel_month,
      travel_year, length_days, styles, budget_amount_minor, budget_currency, budget_eur_cents,
      fx_rate_date
    FROM app.guide_versions live WHERE id = ${versionId}
    RETURNING id`);
  const draftId = rows[0]?.id;
  if (!draftId) throw new Error('The version was not copied');

  await tx.execute(sql`
    INSERT INTO app.guide_days (version_id, day_number, title, notes)
    SELECT ${draftId}, day_number, title, notes
    FROM app.guide_days WHERE version_id = ${versionId}`);

  // A day's number, and a stop's place in it, say which copy belongs to which.
  await tx.execute(sql`
    INSERT INTO app.guide_stops (version_id, seller_id, day_id, position, name, notes, category,
      location, city, country, place_ref, price_amount_minor, price_currency, price_eur_cents,
      is_adult, preview_position)
    SELECT ${draftId}, stop.seller_id, copy.id, stop.position, stop.name, stop.notes, stop.category,
      stop.location, stop.city, stop.country, stop.place_ref, stop.price_amount_minor,
      stop.price_currency, stop.price_eur_cents, stop.is_adult, stop.preview_position
    FROM app.guide_stops stop
    JOIN app.guide_days day ON day.id = stop.day_id
    JOIN app.guide_days copy ON copy.version_id = ${draftId} AND copy.day_number = day.day_number
    WHERE stop.version_id = ${versionId}`);

  await tx.execute(sql`
    INSERT INTO app.guide_stop_photos (stop_id, seller_id, photo_id, position)
    SELECT copy.id, photo.seller_id, photo.photo_id, photo.position
    FROM app.guide_stop_photos photo
    JOIN app.guide_stops stop ON stop.id = photo.stop_id
    JOIN app.guide_days day ON day.id = stop.day_id
    JOIN app.guide_days copy_day
      ON copy_day.version_id = ${draftId} AND copy_day.day_number = day.day_number
    JOIN app.guide_stops copy ON copy.day_id = copy_day.id AND copy.position = stop.position
    WHERE stop.version_id = ${versionId}`);
}

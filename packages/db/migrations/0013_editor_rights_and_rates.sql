-- What the guide editor may do (docs/backend/modules.md). It can't change whose guide it is, nor which
-- version a day or a stop belongs to. Nor a version's state: that comes with publishing (step 4.4).
-- That only the owner does this, and only to a draft, is checked by the service.
GRANT INSERT, DELETE ON app.guides, app.guide_versions, app.guide_days, app.guide_stops,
  app.guide_stop_photos TO rti_app;
--> statement-breakpoint
GRANT UPDATE (price_cents, updated_at) ON app.guides TO rti_app;
--> statement-breakpoint
GRANT UPDATE (title, summary, general_tips, budget_tips, cover_photo_id, countries, travel_month,
  travel_year, length_days, styles, budget_amount_minor, budget_currency, budget_eur_cents,
  fx_rate_date, updated_at) ON app.guide_versions TO rti_app;
--> statement-breakpoint
GRANT UPDATE (day_number, title, notes, updated_at) ON app.guide_days TO rti_app;
--> statement-breakpoint
GRANT UPDATE (day_id, position, name, notes, category, location, city, country, place_ref,
  price_amount_minor, price_currency, price_eur_cents, is_adult, preview_position, updated_at)
  ON app.guide_stops TO rti_app;
--> statement-breakpoint
-- The bank can correct a day's rate, so the job may too.
GRANT SELECT, INSERT, UPDATE (per_eur) ON app.exchange_rates TO rti_app;
--> statement-breakpoint
-- The bank's rates of 31 December 2026, so that the list is never empty: the job brings the next ones.
-- https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml
INSERT INTO app.exchange_rates (rate_date, currency, per_eur)
SELECT '2026-12-31', currency, per_eur
FROM (VALUES
  ('AUD', 1.6330), ('BRL', 6.0522), ('CAD', 1.5278), ('CHF', 0.9209), ('CNY', 7.0565),
  ('CZK', 24.504), ('DKK', 7.4757), ('GBP', 0.83300), ('HKD', 8.3020), ('HUF', 364.45),
  ('IDR', 19605.54), ('ILS', 3.5756), ('INR', 99.0043), ('ISK', 135.00), ('JPY', 172.11),
  ('KRW', 1406.06), ('MXN', 21.2019), ('MYR', 4.4245), ('NOK', 10.5930), ('NZD', 1.9824),
  ('PHP', 68.035), ('PLN', 4.4463), ('RON', 5.3490), ('SEK', 11.2275), ('SGD', 1.3794),
  ('THB', 36.084), ('TRY', 54.8701), ('USD', 1.0585), ('ZAR', 19.1336)
) AS rates (currency, per_eur);

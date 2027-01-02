CREATE TABLE "app"."exchange_rates" (
	"rate_date" date NOT NULL,
	"currency" char(3) NOT NULL,
	"per_eur" numeric(18, 6) NOT NULL,
	CONSTRAINT "exchange_rates_pkey" PRIMARY KEY("currency","rate_date"),
	CONSTRAINT "exchange_rates_currency_check" CHECK ("app"."exchange_rates"."currency" IN ('EUR', 'AUD', 'BRL', 'CAD', 'CHF', 'CNY', 'CZK', 'DKK', 'GBP', 'HKD', 'HUF', 'IDR', 'ILS', 'INR', 'ISK', 'JPY', 'KRW', 'MXN', 'MYR', 'NOK', 'NZD', 'PHP', 'PLN', 'RON', 'SEK', 'SGD', 'THB', 'TRY', 'USD', 'ZAR')),
	CONSTRAINT "exchange_rates_per_eur_check" CHECK ("app"."exchange_rates"."per_eur" > 0)
);
--> statement-breakpoint
ALTER TABLE "app"."guide_stops" ADD COLUMN "place_ref" text;--> statement-breakpoint
ALTER TABLE "app"."guide_versions" ADD COLUMN "fx_rate_date" date;--> statement-breakpoint
ALTER TABLE "app"."guide_days" ADD CONSTRAINT "guide_days_title_check" CHECK (char_length("app"."guide_days"."title") <= 100) NOT VALID;--> statement-breakpoint
ALTER TABLE "app"."guide_days" ADD CONSTRAINT "guide_days_notes_check" CHECK (char_length("app"."guide_days"."notes") <= 1000) NOT VALID;--> statement-breakpoint
ALTER TABLE "app"."guide_stops" ADD CONSTRAINT "guide_stops_notes_check" CHECK (char_length("app"."guide_stops"."notes") <= 2000) NOT VALID;--> statement-breakpoint
ALTER TABLE "app"."guide_stops" ADD CONSTRAINT "guide_stops_city_check" CHECK (char_length("app"."guide_stops"."city") <= 100) NOT VALID;--> statement-breakpoint
ALTER TABLE "app"."guide_stops" ADD CONSTRAINT "guide_stops_place_ref_check" CHECK (char_length("app"."guide_stops"."place_ref") <= 40) NOT VALID;--> statement-breakpoint
ALTER TABLE "app"."guide_versions" ADD CONSTRAINT "guide_versions_summary_check" CHECK (char_length("app"."guide_versions"."summary") <= 600) NOT VALID;--> statement-breakpoint
ALTER TABLE "app"."guide_versions" ADD CONSTRAINT "guide_versions_general_tips_check" CHECK (char_length("app"."guide_versions"."general_tips") <= 3000) NOT VALID;--> statement-breakpoint
ALTER TABLE "app"."guide_versions" ADD CONSTRAINT "guide_versions_budget_tips_check" CHECK (char_length("app"."guide_versions"."budget_tips") <= 1500) NOT VALID;--> statement-breakpoint
ALTER TABLE "app"."guide_days" VALIDATE CONSTRAINT "guide_days_title_check";--> statement-breakpoint
ALTER TABLE "app"."guide_days" VALIDATE CONSTRAINT "guide_days_notes_check";--> statement-breakpoint
ALTER TABLE "app"."guide_stops" VALIDATE CONSTRAINT "guide_stops_notes_check";--> statement-breakpoint
ALTER TABLE "app"."guide_stops" VALIDATE CONSTRAINT "guide_stops_city_check";--> statement-breakpoint
ALTER TABLE "app"."guide_stops" VALIDATE CONSTRAINT "guide_stops_place_ref_check";--> statement-breakpoint
ALTER TABLE "app"."guide_versions" VALIDATE CONSTRAINT "guide_versions_summary_check";--> statement-breakpoint
ALTER TABLE "app"."guide_versions" VALIDATE CONSTRAINT "guide_versions_general_tips_check";--> statement-breakpoint
ALTER TABLE "app"."guide_versions" VALIDATE CONSTRAINT "guide_versions_budget_tips_check";

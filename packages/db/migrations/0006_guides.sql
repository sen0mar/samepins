CREATE TABLE "app"."guide_days" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"version_id" uuid NOT NULL,
	"day_number" smallint NOT NULL,
	"title" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guide_days_id_version_id_unique" UNIQUE("id","version_id"),
	CONSTRAINT "guide_days_day_number_check" CHECK ("app"."guide_days"."day_number" >= 1)
);
--> statement-breakpoint
CREATE TABLE "app"."guide_stop_photos" (
	"stop_id" uuid NOT NULL,
	"seller_id" uuid NOT NULL,
	"photo_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	CONSTRAINT "guide_stop_photos_pkey" PRIMARY KEY("stop_id","position"),
	CONSTRAINT "guide_stop_photos_stop_id_photo_id_unique" UNIQUE("stop_id","photo_id"),
	CONSTRAINT "guide_stop_photos_position_check" CHECK ("app"."guide_stop_photos"."position" BETWEEN 1 AND 10)
);
--> statement-breakpoint
CREATE TABLE "app"."guide_stops" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"version_id" uuid NOT NULL,
	"seller_id" uuid NOT NULL,
	"day_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"name" text NOT NULL,
	"notes" text,
	"category" text NOT NULL,
	"location" geography(Point, 4326) NOT NULL,
	"city" text NOT NULL,
	"country" char(2) NOT NULL,
	"price_amount_minor" bigint,
	"price_currency" char(3),
	"price_eur_cents" integer,
	"is_adult" boolean DEFAULT false NOT NULL,
	"preview_position" smallint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guide_stops_id_seller_id_unique" UNIQUE("id","seller_id"),
	CONSTRAINT "guide_stops_preview_unique" UNIQUE("version_id","preview_position"),
	CONSTRAINT "guide_stops_name_check" CHECK (char_length("app"."guide_stops"."name") BETWEEN 1 AND 120),
	CONSTRAINT "guide_stops_category_check" CHECK ("app"."guide_stops"."category" IN ('sleep', 'eat', 'see', 'do', 'transport', 'other')),
	CONSTRAINT "guide_stops_country_check" CHECK ("app"."guide_stops"."country" ~ '^[A-Z]{2}$'),
	CONSTRAINT "guide_stops_price_check" CHECK (num_nulls("app"."guide_stops"."price_amount_minor", "app"."guide_stops"."price_currency") IN (0, 2)
        AND "app"."guide_stops"."price_amount_minor" >= 0),
	CONSTRAINT "guide_stops_price_currency_check" CHECK ("app"."guide_stops"."price_currency" IN ('EUR', 'AUD', 'BRL', 'CAD', 'CHF', 'CNY', 'CZK', 'DKK', 'GBP', 'HKD', 'HUF', 'IDR', 'ILS', 'INR', 'ISK', 'JPY', 'KRW', 'MXN', 'MYR', 'NOK', 'NZD', 'PHP', 'PLN', 'RON', 'SEK', 'SGD', 'THB', 'TRY', 'USD', 'ZAR')),
	CONSTRAINT "guide_stops_preview_position_check" CHECK ("app"."guide_stops"."preview_position" BETWEEN 1 AND 5),
	CONSTRAINT "guide_stops_adult_check" CHECK (NOT ("app"."guide_stops"."is_adult" AND "app"."guide_stops"."preview_position" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "app"."guide_versions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"guide_id" uuid NOT NULL,
	"seller_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"state" text DEFAULT 'draft' NOT NULL,
	"title" text,
	"summary" text,
	"general_tips" text,
	"budget_tips" text,
	"cover_photo_id" uuid,
	"countries" char(2)[],
	"travel_month" smallint,
	"travel_year" smallint,
	"length_days" smallint,
	"styles" text[] DEFAULT '{}' NOT NULL,
	"budget_amount_minor" bigint,
	"budget_currency" char(3),
	"budget_eur_cents" integer,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guide_versions_guide_id_number_unique" UNIQUE("guide_id","number"),
	CONSTRAINT "guide_versions_id_seller_id_unique" UNIQUE("id","seller_id"),
	CONSTRAINT "guide_versions_id_guide_id_unique" UNIQUE("id","guide_id"),
	CONSTRAINT "guide_versions_state_check" CHECK ("app"."guide_versions"."state" IN ('draft', 'published', 'superseded')),
	CONSTRAINT "guide_versions_title_check" CHECK (char_length("app"."guide_versions"."title") BETWEEN 5 AND 100),
	CONSTRAINT "guide_versions_countries_check" CHECK (cardinality("app"."guide_versions"."countries") BETWEEN 1 AND 10),
	CONSTRAINT "guide_versions_travel_month_check" CHECK ("app"."guide_versions"."travel_month" BETWEEN 1 AND 12),
	CONSTRAINT "guide_versions_travel_year_check" CHECK ("app"."guide_versions"."travel_year" BETWEEN 2000 AND 2100),
	CONSTRAINT "guide_versions_length_days_check" CHECK ("app"."guide_versions"."length_days" BETWEEN 1 AND 90),
	CONSTRAINT "guide_versions_styles_check" CHECK (cardinality("app"."guide_versions"."styles") <= 3
        AND "app"."guide_versions"."styles" <@ ARRAY['city', 'nature', 'beach', 'adventure', 'food', 'culture', 'nightlife', 'road_trip', 'backpacking', 'solo', 'couple', 'friends', 'family']),
	CONSTRAINT "guide_versions_budget_check" CHECK ("app"."guide_versions"."budget_amount_minor" > 0),
	CONSTRAINT "guide_versions_budget_currency_check" CHECK ("app"."guide_versions"."budget_currency" IN ('EUR', 'AUD', 'BRL', 'CAD', 'CHF', 'CNY', 'CZK', 'DKK', 'GBP', 'HKD', 'HUF', 'IDR', 'ILS', 'INR', 'ISK', 'JPY', 'KRW', 'MXN', 'MYR', 'NOK', 'NZD', 'PHP', 'PLN', 'RON', 'SEK', 'SGD', 'THB', 'TRY', 'USD', 'ZAR')),
	CONSTRAINT "guide_versions_complete_check" CHECK ("app"."guide_versions"."state" = 'draft' OR num_nulls("app"."guide_versions"."title", "app"."guide_versions"."summary",
        "app"."guide_versions"."cover_photo_id", "app"."guide_versions"."countries", "app"."guide_versions"."travel_month", "app"."guide_versions"."travel_year",
        "app"."guide_versions"."length_days", "app"."guide_versions"."budget_amount_minor", "app"."guide_versions"."budget_currency",
        "app"."guide_versions"."budget_eur_cents") = 0)
);
--> statement-breakpoint
CREATE TABLE "app"."guides" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"code" text NOT NULL,
	"seller_id" uuid NOT NULL,
	"is_demo" boolean NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"current_version_id" uuid,
	"language" char(2) NOT NULL,
	"price_cents" integer,
	"is_adult" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guides_code_unique" UNIQUE("code"),
	CONSTRAINT "guides_id_seller_id_unique" UNIQUE("id","seller_id"),
	CONSTRAINT "guides_id_is_demo_unique" UNIQUE("id","is_demo"),
	CONSTRAINT "guides_code_check" CHECK ("app"."guides"."code" ~ '^[1-9A-HJ-NP-Za-km-z]{10}$'),
	CONSTRAINT "guides_status_check" CHECK ("app"."guides"."status" IN ('draft', 'published', 'unpublished', 'removed', 'taken_down')),
	CONSTRAINT "guides_language_check" CHECK ("app"."guides"."language" ~ '^[a-z]{2}$'),
	CONSTRAINT "guides_price_cents_check" CHECK ("app"."guides"."price_cents" BETWEEN 500 AND 5000 AND "app"."guides"."price_cents" % 100 = 0),
	CONSTRAINT "guides_live_check" CHECK ("app"."guides"."status" = 'draft'
        OR ("app"."guides"."current_version_id" IS NOT NULL AND "app"."guides"."price_cents" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "app"."photos" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"owner_id" uuid NOT NULL,
	"purpose" text NOT NULL,
	"status" text DEFAULT 'uploading' NOT NULL,
	"width" integer,
	"height" integer,
	"bytes" integer,
	"blur_data" text,
	"ready_at" timestamp with time zone,
	"erased_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "photos_id_owner_id_unique" UNIQUE("id","owner_id"),
	CONSTRAINT "photos_purpose_check" CHECK ("app"."photos"."purpose" IN ('guide', 'saved_trip', 'avatar')),
	CONSTRAINT "photos_status_check" CHECK ("app"."photos"."status" IN ('uploading', 'ready', 'failed', 'erased')),
	CONSTRAINT "photos_blur_data_check" CHECK (length("app"."photos"."blur_data") <= 1024),
	CONSTRAINT "photos_erased_at_check" CHECK (("app"."photos"."status" = 'erased') = ("app"."photos"."erased_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."guide_days" ADD CONSTRAINT "guide_days_version_id_guide_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "app"."guide_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."guide_stop_photos" ADD CONSTRAINT "guide_stop_photos_stop_fk" FOREIGN KEY ("stop_id","seller_id") REFERENCES "app"."guide_stops"("id","seller_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."guide_stops" ADD CONSTRAINT "guide_stops_version_fk" FOREIGN KEY ("version_id","seller_id") REFERENCES "app"."guide_versions"("id","seller_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."guide_stops" ADD CONSTRAINT "guide_stops_day_fk" FOREIGN KEY ("day_id","version_id") REFERENCES "app"."guide_days"("id","version_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."guide_versions" ADD CONSTRAINT "guide_versions_guide_fk" FOREIGN KEY ("guide_id","seller_id") REFERENCES "app"."guides"("id","seller_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."guides" ADD CONSTRAINT "guides_seller_fk" FOREIGN KEY ("seller_id","is_demo") REFERENCES "app"."profiles"("user_id","is_demo") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."photos" ADD CONSTRAINT "photos_owner_id_profiles_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "app"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "guide_stop_photos_photo_id_index" ON "app"."guide_stop_photos" USING btree ("photo_id");--> statement-breakpoint
CREATE UNIQUE INDEX "guide_versions_one_draft" ON "app"."guide_versions" USING btree ("guide_id") WHERE "app"."guide_versions"."state" = 'draft';--> statement-breakpoint
CREATE UNIQUE INDEX "guide_versions_one_published" ON "app"."guide_versions" USING btree ("guide_id") WHERE "app"."guide_versions"."state" = 'published';--> statement-breakpoint
CREATE INDEX "guides_seller_id_index" ON "app"."guides" USING btree ("seller_id");--> statement-breakpoint
CREATE INDEX "photos_owner_id_index" ON "app"."photos" USING btree ("owner_id");
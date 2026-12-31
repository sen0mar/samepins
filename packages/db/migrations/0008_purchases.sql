CREATE TABLE "app"."email_log" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"user_id" uuid NOT NULL,
	"template" text NOT NULL,
	"locale" text NOT NULL,
	"dedupe_key" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"ses_message_id" text,
	"purchase_id" uuid,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "email_log_dedupe_key_unique" UNIQUE("dedupe_key"),
	CONSTRAINT "email_log_template_check" CHECK ("app"."email_log"."template" IN ('purchase-receipt')),
	CONSTRAINT "email_log_locale_check" CHECK ("app"."email_log"."locale" IN ('en', 'es', 'it', 'fr')),
	CONSTRAINT "email_log_status_check" CHECK ("app"."email_log"."status" IN ('queued', 'sent', 'failed', 'suppressed'))
);
--> statement-breakpoint
CREATE TABLE "app"."purchases" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"buyer_id" uuid NOT NULL,
	"is_demo" boolean NOT NULL,
	"guide_id" uuid NOT NULL,
	"seller_id" uuid NOT NULL,
	"guide_version_id" uuid NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"livemode" boolean NOT NULL,
	"currency" char(3) DEFAULT 'EUR' NOT NULL,
	"price_cents" integer NOT NULL,
	"vat_country" char(2) NOT NULL,
	"vat_scheme" text NOT NULL,
	"vat_rate_bp" integer NOT NULL,
	"vat_cents" integer NOT NULL,
	"net_cents" integer NOT NULL,
	"commission_rate_bp" integer NOT NULL,
	"commission_cents" integer NOT NULL,
	"application_fee_cents" integer NOT NULL,
	"declared_country" char(2) NOT NULL,
	"viewer_country" char(2),
	"card_country" char(2),
	"consent_text_id" uuid NOT NULL,
	"consent_at" timestamp with time zone NOT NULL,
	"stripe_account_id" text NOT NULL,
	"stripe_checkout_session_id" text NOT NULL,
	"stripe_payment_intent_id" text,
	"stripe_charge_id" text,
	"refunded_cents" integer DEFAULT 0 NOT NULL,
	"paid_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "purchases_checkout_session_unique" UNIQUE("stripe_checkout_session_id"),
	CONSTRAINT "purchases_payment_intent_unique" UNIQUE("stripe_payment_intent_id"),
	CONSTRAINT "purchases_id_buyer_id_guide_id_unique" UNIQUE("id","buyer_id","guide_id"),
	CONSTRAINT "purchases_status_check" CHECK ("app"."purchases"."status" IN ('pending', 'paid', 'partially_refunded', 'refunded', 'charged_back', 'expired')),
	CONSTRAINT "purchases_buyer_check" CHECK ("app"."purchases"."buyer_id" <> "app"."purchases"."seller_id"),
	CONSTRAINT "purchases_demo_check" CHECK (NOT ("app"."purchases"."is_demo" AND "app"."purchases"."livemode")),
	CONSTRAINT "purchases_currency_check" CHECK ("app"."purchases"."currency" = 'EUR'),
	CONSTRAINT "purchases_price_cents_check" CHECK ("app"."purchases"."price_cents" BETWEEN 500 AND 5000),
	CONSTRAINT "purchases_vat_scheme_check" CHECK ("app"."purchases"."vat_scheme" IN ('franchise_en_base', 'standard')),
	CONSTRAINT "purchases_vat_rate_bp_check" CHECK ("app"."purchases"."vat_rate_bp" BETWEEN 0 AND 3000
        AND ("app"."purchases"."vat_scheme" = 'standard' OR "app"."purchases"."vat_rate_bp" = 0)),
	CONSTRAINT "purchases_money_check" CHECK ("app"."purchases"."price_cents" = "app"."purchases"."net_cents" + "app"."purchases"."vat_cents"
        AND "app"."purchases"."application_fee_cents" = "app"."purchases"."commission_cents" + "app"."purchases"."vat_cents"
        AND least("app"."purchases"."vat_cents", "app"."purchases"."net_cents", "app"."purchases"."commission_cents") >= 0
        AND "app"."purchases"."application_fee_cents" <= "app"."purchases"."price_cents"),
	CONSTRAINT "purchases_refunded_cents_check" CHECK ("app"."purchases"."refunded_cents" BETWEEN 0 AND "app"."purchases"."price_cents"),
	CONSTRAINT "purchases_countries_check" CHECK ("app"."purchases"."vat_country" ~ '^[A-Z]{2}$' AND "app"."purchases"."declared_country" ~ '^[A-Z]{2}$'
        AND "app"."purchases"."viewer_country" ~ '^[A-Z]{2}$' AND "app"."purchases"."card_country" ~ '^[A-Z]{2}$'),
	CONSTRAINT "purchases_paid_at_check" CHECK ("app"."purchases"."status" IN ('pending', 'expired') OR "app"."purchases"."paid_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "app"."vat_rates" (
	"country" char(2) NOT NULL,
	"valid_from" date NOT NULL,
	"rate_bp" integer NOT NULL,
	CONSTRAINT "vat_rates_pkey" PRIMARY KEY("country","valid_from"),
	CONSTRAINT "vat_rates_country_check" CHECK ("app"."vat_rates"."country" ~ '^[A-Z]{2}$'),
	CONSTRAINT "vat_rates_rate_bp_check" CHECK ("app"."vat_rates"."rate_bp" BETWEEN 0 AND 3000)
);
--> statement-breakpoint
ALTER TABLE "app"."email_log" ADD CONSTRAINT "email_log_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."email_log" ADD CONSTRAINT "email_log_purchase_id_purchases_id_fk" FOREIGN KEY ("purchase_id") REFERENCES "app"."purchases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."purchases" ADD CONSTRAINT "purchases_consent_text_id_legal_texts_id_fk" FOREIGN KEY ("consent_text_id") REFERENCES "app"."legal_texts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."purchases" ADD CONSTRAINT "purchases_buyer_fk" FOREIGN KEY ("buyer_id","is_demo") REFERENCES "app"."profiles"("user_id","is_demo") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."purchases" ADD CONSTRAINT "purchases_guide_fk" FOREIGN KEY ("guide_id","is_demo") REFERENCES "app"."guides"("id","is_demo") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."purchases" ADD CONSTRAINT "purchases_seller_fk" FOREIGN KEY ("guide_id","seller_id") REFERENCES "app"."guides"("id","seller_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."purchases" ADD CONSTRAINT "purchases_version_fk" FOREIGN KEY ("guide_version_id","guide_id") REFERENCES "app"."guide_versions"("id","guide_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "email_log_user_id_index" ON "app"."email_log" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "email_log_purchase_id_index" ON "app"."email_log" USING btree ("purchase_id");--> statement-breakpoint
CREATE UNIQUE INDEX "purchases_one_per_guide" ON "app"."purchases" USING btree ("buyer_id","guide_id","livemode") WHERE "app"."purchases"."status" IN ('pending', 'paid', 'partially_refunded');--> statement-breakpoint
CREATE INDEX "purchases_buyer_id_index" ON "app"."purchases" USING btree ("buyer_id");--> statement-breakpoint
CREATE INDEX "purchases_seller_id_paid_at_index" ON "app"."purchases" USING btree ("seller_id","paid_at");--> statement-breakpoint
CREATE INDEX "purchases_guide_id_owned_index" ON "app"."purchases" USING btree ("guide_id") WHERE "app"."purchases"."status" IN ('paid', 'partially_refunded');--> statement-breakpoint
CREATE INDEX "purchases_expires_at_pending_index" ON "app"."purchases" USING btree ("expires_at") WHERE "app"."purchases"."status" = 'pending';
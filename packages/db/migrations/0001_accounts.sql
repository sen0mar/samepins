CREATE SCHEMA "app";
--> statement-breakpoint
CREATE SCHEMA "auth";
--> statement-breakpoint
CREATE SCHEMA "rate_limit";
--> statement-breakpoint
CREATE TABLE "auth"."account" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"user_id" uuid NOT NULL,
	"provider_id" text NOT NULL,
	"account_id" text NOT NULL,
	"password" text,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app"."legal_texts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"kind" text NOT NULL,
	"version" integer NOT NULL,
	"locale" text NOT NULL,
	"body" text NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "legal_texts_kind_version_locale_unique" UNIQUE("kind","version","locale"),
	CONSTRAINT "legal_texts_kind_check" CHECK ("app"."legal_texts"."kind" IN ('withdrawal_waiver', 'terms', 'seller_agreement', 'privacy')),
	CONSTRAINT "legal_texts_locale_check" CHECK ("app"."legal_texts"."locale" IN ('en', 'es', 'it', 'fr')),
	CONSTRAINT "legal_texts_version_check" CHECK ("app"."legal_texts"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "app"."profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"handle" text NOT NULL,
	"handle_changed_at" timestamp with time zone,
	"display_name" text NOT NULL,
	"bio" text,
	"social_links" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"locale" text DEFAULT 'en' NOT NULL,
	"residence_country" char(2),
	"birth_date" date,
	"min_age_confirmed_at" timestamp with time zone NOT NULL,
	"terms_text_id" uuid,
	"terms_accepted_at" timestamp with time zone,
	"role" text DEFAULT 'user' NOT NULL,
	"suspended_at" timestamp with time zone,
	"suspended_until" timestamp with time zone,
	"sessions_valid_after" timestamp with time zone,
	"is_demo" boolean DEFAULT false NOT NULL,
	"demo_expires_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_handle_unique" UNIQUE("handle"),
	CONSTRAINT "profiles_user_id_is_demo_unique" UNIQUE("user_id","is_demo"),
	CONSTRAINT "profiles_handle_check" CHECK ("app"."profiles"."handle" ~ '^[a-z0-9_]{3,30}$'),
	CONSTRAINT "profiles_display_name_check" CHECK (char_length("app"."profiles"."display_name") BETWEEN 1 AND 60),
	CONSTRAINT "profiles_bio_check" CHECK (char_length("app"."profiles"."bio") <= 500),
	CONSTRAINT "profiles_social_links_check" CHECK (jsonb_typeof("app"."profiles"."social_links") = 'object'),
	CONSTRAINT "profiles_locale_check" CHECK ("app"."profiles"."locale" IN ('en', 'es', 'it', 'fr')),
	CONSTRAINT "profiles_residence_country_check" CHECK ("app"."profiles"."residence_country" ~ '^[A-Z]{2}$'),
	CONSTRAINT "profiles_role_check" CHECK ("app"."profiles"."role" IN ('user', 'moderator', 'admin')),
	CONSTRAINT "profiles_demo_expires_at_check" CHECK ("app"."profiles"."is_demo" OR "app"."profiles"."demo_expires_at" IS NULL)
);
--> statement-breakpoint
CREATE TABLE "rate_limit"."counters" (
	"key" text PRIMARY KEY NOT NULL,
	"hits" integer NOT NULL,
	"resets_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth"."session" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"user_id" uuid NOT NULL,
	"token" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "auth"."user" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "auth"."verification" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "auth"."account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."profiles" ADD CONSTRAINT "profiles_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."profiles" ADD CONSTRAINT "profiles_terms_text_id_legal_texts_id_fk" FOREIGN KEY ("terms_text_id") REFERENCES "app"."legal_texts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_user_id_index" ON "auth"."account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "profiles_demo_expires_at_index" ON "app"."profiles" USING btree ("demo_expires_at") WHERE "app"."profiles"."is_demo";--> statement-breakpoint
CREATE INDEX "counters_resets_at_index" ON "rate_limit"."counters" USING btree ("resets_at");--> statement-breakpoint
CREATE INDEX "session_user_id_index" ON "auth"."session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_index" ON "auth"."verification" USING btree ("identifier");
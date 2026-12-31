CREATE TABLE "app"."seller_accounts" (
	"user_id" uuid NOT NULL,
	"livemode" boolean NOT NULL,
	"seller_type" text NOT NULL,
	"business_name" text,
	"country" char(2) NOT NULL,
	"agreement_text_id" uuid NOT NULL,
	"agreement_accepted_at" timestamp with time zone NOT NULL,
	"stripe_account_id" text,
	"onboarding_status" text DEFAULT 'not_started' NOT NULL,
	"charges_enabled" boolean DEFAULT false NOT NULL,
	"payouts_enabled" boolean DEFAULT false NOT NULL,
	"stripe_checked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "seller_accounts_pkey" PRIMARY KEY("user_id","livemode"),
	CONSTRAINT "seller_accounts_stripe_account_id_unique" UNIQUE("stripe_account_id"),
	CONSTRAINT "seller_accounts_seller_type_check" CHECK ("app"."seller_accounts"."seller_type" IN ('private', 'business')),
	CONSTRAINT "seller_accounts_business_name_check" CHECK ("app"."seller_accounts"."seller_type" = 'business' OR "app"."seller_accounts"."business_name" IS NULL),
	CONSTRAINT "seller_accounts_country_check" CHECK ("app"."seller_accounts"."country" ~ '^[A-Z]{2}$'),
	CONSTRAINT "seller_accounts_onboarding_status_check" CHECK ("app"."seller_accounts"."onboarding_status" IN ('not_started', 'pending', 'action_needed', 'complete'))
);
--> statement-breakpoint
CREATE TABLE "app"."stripe_events" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text,
	"type" text NOT NULL,
	"livemode" boolean NOT NULL,
	"stripe_created_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"payload" jsonb
);
--> statement-breakpoint
ALTER TABLE "app"."seller_accounts" ADD CONSTRAINT "seller_accounts_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."seller_accounts" ADD CONSTRAINT "seller_accounts_agreement_text_id_legal_texts_id_fk" FOREIGN KEY ("agreement_text_id") REFERENCES "app"."legal_texts"("id") ON DELETE no action ON UPDATE no action;
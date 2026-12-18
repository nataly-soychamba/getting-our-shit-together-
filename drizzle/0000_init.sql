CREATE TABLE "adjustments" (
	"id" serial PRIMARY KEY NOT NULL,
	"statement_month" text NOT NULL,
	"description" text NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"nataly_owes" numeric(12, 2) NOT NULL,
	"trip_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "expenses" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"month" text NOT NULL,
	"description" text NOT NULL,
	"category" text DEFAULT 'Other' NOT NULL,
	"kind" text DEFAULT 'variable' NOT NULL,
	"currency" text DEFAULT 'BRL' NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"paid_by" text NOT NULL,
	"philip_share" numeric(6, 4) NOT NULL,
	"trip_id" integer,
	"source" text DEFAULT 'manual' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fixed_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"description" text NOT NULL,
	"category" text DEFAULT 'Utilities' NOT NULL,
	"currency" text DEFAULT 'BRL' NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"paid_by" text NOT NULL,
	"philip_share" numeric(6, 4) NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "installment_plans" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"total" numeric(12, 2) NOT NULL,
	"installments" integer NOT NULL,
	"monthly_amount" numeric(12, 2) NOT NULL,
	"start_month" text NOT NULL,
	"paid_by" text NOT NULL,
	"philip_share" numeric(6, 4) NOT NULL,
	"trip_id" integer,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"from_person" text NOT NULL,
	"amount_usd" numeric(12, 2) NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "statements" (
	"month" text PRIMARY KEY NOT NULL,
	"fx_rates" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"total_usd" numeric(12, 2),
	"closed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "trips" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"start_date" date,
	"end_date" date,
	"status" text DEFAULT 'open' NOT NULL,
	"settlement_mode" text,
	"settled_into" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "adjustments" ADD CONSTRAINT "adjustments_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "installment_plans" ADD CONSTRAINT "installment_plans_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE set null ON UPDATE no action;
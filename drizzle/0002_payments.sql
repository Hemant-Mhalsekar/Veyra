CREATE TYPE "public"."payment_status" AS ENUM('created', 'failed', 'paid', 'refund_due', 'refunding', 'refunded');--> statement-breakpoint
CREATE TABLE "payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"gateway_order" text NOT NULL,
	"gateway_payment" text,
	"currency" text NOT NULL,
	"amount" integer NOT NULL,
	"status" "payment_status" DEFAULT 'created' NOT NULL,
	"problem" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_order_id_unique" UNIQUE("order_id"),
	CONSTRAINT "payments_gateway_order_unique" UNIQUE("gateway_order"),
	CONSTRAINT "payments_gateway_payment_unique" UNIQUE("gateway_payment"),
	CONSTRAINT "payments_positive" CHECK ("payments"."amount" > 0)
);
--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
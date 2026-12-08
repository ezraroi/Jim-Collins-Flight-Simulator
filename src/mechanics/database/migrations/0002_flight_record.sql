CREATE TABLE "flight_events" (
	"sequence" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "flight_events_sequence_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"flight_id" text NOT NULL,
	"step" text NOT NULL,
	"attempt" text NOT NULL,
	"turn_index" integer NOT NULL,
	"retry" integer NOT NULL,
	"pilot_id" text NOT NULL,
	"at" text NOT NULL,
	"data" json NOT NULL,
	CONSTRAINT "flight_events_key" UNIQUE("flight_id","step","attempt","turn_index","retry")
);
--> statement-breakpoint
CREATE INDEX "flight_events_pilot" ON "flight_events" USING btree ("pilot_id","flight_id");
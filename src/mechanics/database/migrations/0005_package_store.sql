CREATE TABLE "package_events" (
	"sequence" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "package_events_sequence_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"preparation_id" text NOT NULL,
	"step" text NOT NULL,
	"attempt" text NOT NULL,
	"turn_index" integer NOT NULL,
	"retry" integer NOT NULL,
	"at" text NOT NULL,
	"data" json NOT NULL,
	"schema_version" text NOT NULL,
	CONSTRAINT "package_events_key" UNIQUE("preparation_id","step","attempt","turn_index","retry")
);

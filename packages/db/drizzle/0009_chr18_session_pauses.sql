CREATE TABLE "focus_session_pauses" (
	"session_id" uuid NOT NULL,
	"paused_at" timestamp with time zone NOT NULL,
	"operation_id" uuid NOT NULL,
	CONSTRAINT "focus_session_pauses_session_id_paused_at_pk" PRIMARY KEY("session_id","paused_at"),
	CONSTRAINT "focus_session_pauses_operation_id_unique" UNIQUE("operation_id")
);
--> statement-breakpoint
ALTER TABLE "focus_session_pauses" ADD CONSTRAINT "focus_session_pauses_session_id_focus_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."focus_sessions"("id") ON DELETE cascade ON UPDATE restrict;
-- MVP §11, *The flight record*, *How a pilot identifies themself*; #87
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'application') THEN
    CREATE ROLE application NOLOGIN;
  END IF;
END
$$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO application;
--> statement-breakpoint
GRANT SELECT, INSERT ON pilots, sign_in_identities TO application;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON better_auth_user, better_auth_session, better_auth_account, better_auth_verification TO application;

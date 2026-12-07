// MVP §11, *How a pilot identifies themself*; IF-30; #79
interface LocalSignInAttempt {
  address: string;
  password: string;
  newAccount: boolean;
}

export type SignInOutcome = { kind: "signed-in"; headers: Headers } | { kind: "not-allowed" } | { kind: "not-matched" };

export interface SignIn {
  signInLocally(attempt: LocalSignInAttempt): Promise<SignInOutcome>;
  pilotOf(headers: Headers): Promise<string | undefined>;
}

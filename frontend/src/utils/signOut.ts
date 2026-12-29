interface SignOutClient {
  auth: { signOut: () => Promise<{ error: unknown }> };
}

/** Ends the session. False means the user is still signed in and can retry. */
export async function signOut(client: SignOutClient): Promise<boolean> {
  try {
    const { error } = await client.auth.signOut();
    return !error;
  } catch {
    return false;
  }
}

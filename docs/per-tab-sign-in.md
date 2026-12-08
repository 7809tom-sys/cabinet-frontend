# Staying signed in

A person who signs in on cabinetdealz.com stays signed in until they choose
Sign out. That includes a reload, a new tab, a duplicated tab, switching away
and coming back, and a design session that runs longer than the access token.

## What the browser stores

The Supabase session (access token and refresh token) is in `localStorage`
under `cabinetdealz.auth.session.v1`. Every tab of this browser reads that one
record. `persistSession` and `autoRefreshToken` are both on, and the library's
cross-tab channel stays open so a refresh or a sign-out is seen by the other
tabs.

`signOut({ scope: "local" })` ends this browser only. Other devices keep their
own refresh tokens. The API still verifies the access token on every request.

An older build kept the session in `sessionStorage`, one copy per tab, and
closed the cross-tab channel. That signed people out while they were designing:

- A new tab has empty `sessionStorage`, so it looked logged out.
- Duplicating a tab copies the refresh token. Supabase rotates refresh tokens.
  The second copy's refresh is rejected and the whole token family is revoked,
  which signs out the tab they were working in.
- A phone can drop `sessionStorage` when it discards a background tab.

On the first load after this change, a session still sitting in `sessionStorage`
or under the old `sb-<project-ref>-auth-token` key is copied into the durable
key and the extra copy is removed. The person is not asked to sign in again
just because the store moved. If `localStorage` cannot accept the copy, the
old record is left where it is.

## What a null profile means

`auth.me` returns no user when the access token on that request was missing or
rejected. That happens for a moment while a refresh is in flight. The header
and the designer keep the profile they already loaded, and a 401 does not send
the browser to `/signin` while a session is still stored. Sign out is the path
that clears it.

An open design keeps writing its local recovery draft under the signed-in
account id across that gap, so the guest key does not replace the account draft.

## Supabase project settings

No dashboard change is required for the code fix. Two settings will undo it if
they are tightened:

- **Inactivity timeout** and **time-box user sessions**, if set shorter than a
  design session, revoke the refresh token while someone is idle. Leave the
  inactivity timeout unset (Supabase's default) unless a shorter cap is a
  deliberate product decision.
- **Refresh token reuse interval** should stay at least the default of 10
  seconds. A value of 0 revokes the session when two tabs refresh at the same
  moment.

The access token itself stays short-lived. The server still checks its
signature, audience, and expiry. This change only makes sure the browser still
has the refresh token when that expiry arrives.

## Checking it

```bash
pnpm exec vitest run client/src/lib/authSessionPersistence.test.ts client/src/lib/supabaseAuthStorage.test.ts client/src/_core/hooks/useAuth.sessionHold.test.tsx
pnpm run test:e2e:per-tab-sign-in
```

The unit test drives the real supabase-js client: an access token inside the
refresh window is rotated, a second tab reads the new refresh token instead of
presenting the old one, and a rejected proactive refresh does not delete a
still-valid session. The browser test signs in through the real form, opens a
second tab, reloads, expires the access token, and checks the same person is
still signed in until Sign out.

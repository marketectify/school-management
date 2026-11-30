# Recover the owner's administrator password

`SEED_ADMIN_PASSWORD` only supplies the initial password when an account is created. Editing it in Hostinger does not change an existing account's stored password.

Use Forgot password when email verification is configured. If you cannot receive a reset code, the hosting owner can run the following one-time recovery during deployment.

## Hostinger steps

1. Merge the administrator recovery change and open **Environment variables** for `school-management.marketectify.com`.
2. Set `SEED_ADMIN_EMAIL` to the existing administrator's exact login email.
3. Set `SEED_ADMIN_PASSWORD` to the new password you want to use (12–128 characters). Enter it without added quotes, surrounding spaces or line breaks.
4. Add `ADMIN_PASSWORD_RESET_ONCE` with a new random identifier of 32–128 letters, digits, underscores or hyphens. A fresh UUID is accepted. This is an operation identifier, not a login password; use a new value for each recovery.
5. Save and redeploy. In Runtime logs look for **Administrator password reset completed.**
6. Log in using `SEED_ADMIN_EMAIL` and the new `SEED_ADMIN_PASSWORD`.
7. Remove `ADMIN_PASSWORD_RESET_ONCE` from Environment variables and redeploy again.

If the runtime logs show **Administrator recovery was already applied**, the identifier was previously used. Changing the password alone will not run that operation again. Use a fresh recovery identifier when intentionally performing another reset.

## Scope and protections

- Recovery has no public HTTP endpoint and requires control of the server environment.
- It can update only an existing account whose role is `admin`; it never creates an account or promotes another role.
- The account's email, role, status and school records are preserved. An inactive or blocked administrator remains inactive or blocked.
- The password hash, credential version, login-session revocation and one-time marker are changed in one MongoDB transaction. MongoDB Atlas supports this deployment requirement.
- The consumed marker is stored permanently. Leaving the old flag set cannot repeatedly overwrite the password on restarts or redeploys.
- Passwords and recovery identifiers are never printed to application logs. A configuration or transaction error leaves the original account unchanged and lets the application start normally.

If recovery fails, Runtime logs include a short error code. Check the target email, password length and MongoDB transaction support. Do not change unrelated database records or delete the administrator account.

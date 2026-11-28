# Security Policy

## Supported versions

Only the latest version on the default branch receives fixes.

## Reporting a vulnerability

**Please do not open a public issue for a security problem.** E-mail <humamtaibehh@gmail.com> with the subject
`[SECURITY] GreenDrive` and include what you found, how to reproduce it and the impact. Never send real
passwords or other people's data.

## Areas of interest

- API keys exposed in the built JavaScript (everything prefixed `VITE_` is public).
- Firestore security rules that let one user read or change another user's data.

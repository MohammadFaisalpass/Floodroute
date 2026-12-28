# FloodRoute branded authentication email

Supabase Auth remains the authentication and delivery system. These assets provide FloodRoute branding for invitation emails.

## 1. Logo

The public logo is deployed at:

`https://floodroute-flax.vercel.app/floodroute-email-logo.svg`

The email template uses this absolute URL so email clients can load it.

## 2. Invitation template

After the logo asset is deployed, open Supabase Dashboard → Authentication → Email Templates → Invite User.

- Subject: `You're invited to FloodRoute`
- Replace the template body with the complete contents of [invite.html](./invite.html).
- Keep `{{ .ConfirmationURL }}` intact. It is the Supabase-generated secure invitation URL; do not hardcode a localhost URL.

## 3. Sender display name

The sender name shown in the inbox is controlled by Supabase Auth SMTP configuration, not by the HTML template.

Set:
- SMTP sender name: `FloodRoute`
- From address: a verified address on a domain you control, for example `no-reply@your-domain.example`

Important: Supabase's built-in default SMTP does not provide the same production branding and delivery controls. To set a custom sender name reliably, configure a custom SMTP provider in Supabase → Project Settings → Authentication → SMTP Settings (dashboard labels may vary). Supabase still creates the Auth email and manages the secure links; the SMTP provider transports the message.

Do not put SMTP passwords or provider API keys in this repository or frontend environment variables.

## 4. URL configuration

In Authentication → URL Configuration:
- Site URL: `https://floodroute-flax.vercel.app`
- Redirect URL allow-list includes: `https://floodroute-flax.vercel.app/auth/callback`

Send a fresh invitation after saving these settings. Old invitation emails are not rewritten.

## 5. Verification

Send a fresh test invitation and confirm:
- Inbox sender display name says FloodRoute (not Supabase).
- Logo loads and the email body has FloodRoute styling.
- Accept invitation link is a Supabase verification URL and redirects to `https://floodroute-flax.vercel.app/auth/callback`.

A branded template changes the visible email content; the SMTP sender configuration changes the inbox sender name. Both are required for complete branding.

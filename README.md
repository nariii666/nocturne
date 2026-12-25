# NOCTURNE — music visualizer

A Next.js + TypeScript starter for a dark lyric-focused music dashboard inspired by the supplied screen recording.

## Requirements
- Node.js 20.9+
- Spotify Developer app (optional)
- Apple Developer account with MusicKit key (optional)
- Google Cloud project with YouTube Data API v3 and OAuth consent configured (optional)

## Run locally
```bash
npm install
cp .env.example .env.local
npm run dev
```
Open http://localhost:3000.

## Provider setup

### Spotify
1. Create an app in the Spotify Developer Dashboard.
2. Add `http://localhost:3000/` as a Redirect URI.
3. Put its Client ID in `NEXT_PUBLIC_SPOTIFY_CLIENT_ID`.
4. The app uses Authorization Code with PKCE and requests private/collaborative playlist read scopes.
5. Playlist metadata is imported. Full remote playback is not implemented in this starter; Spotify Web Playback SDK requires Premium and an eligible browser/device. Spotify also controls which playback endpoints are available to an app.

### Apple Music
1. Enable MusicKit for an Apple Developer identifier and create a MusicKit key.
2. Set `APPLE_TEAM_ID`, `APPLE_KEY_ID`, and `APPLE_PRIVATE_KEY` in `.env.local`.
3. Restart the server. `/api/apple-token` signs a short-lived ES256 developer token on the server.
4. Users need to authorize MusicKit and an active Apple Music subscription for full catalog playback. Library playlist access is requested after authorization.

### YouTube
1. Enable YouTube Data API v3 in Google Cloud.
2. Create an OAuth 2.0 Web Client ID and add `http://localhost:3000` as an authorized JavaScript origin.
3. Set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` and `NEXT_PUBLIC_YOUTUBE_API_KEY` (the API key is reserved for public metadata features).
4. Configure the OAuth consent screen and test users if the app is in testing.
5. The app requests read-only YouTube playlist access and embeds a selected playlist using YouTube's official iframe player.

## Important notes
- Never put Spotify client secrets, Apple private keys, or Google client secrets in frontend code.
- `.env.local` should never be committed.
- This is a functional integration starter, not a production-ready streaming service. Each provider has separate playback rules, account scopes, subscription requirements, regional availability, and branding/API policies.
- The lyric lines shown are original demo placeholders. This starter does not scrape or redistribute copyrighted lyrics. To show synchronized lyrics, integrate a licensed lyrics provider or user-provided lyric source and honor its display terms.
- Add a production database/session store, CSRF/state validation, token refresh and secure server-side token storage before deploying to real users.

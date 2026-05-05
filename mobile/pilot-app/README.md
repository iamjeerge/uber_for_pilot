# Pilot App — React Native (Expo)

Field-operations mobile interface for drone pilots on the Uber for Pilot platform.

## Stack

- **Expo SDK 51** + React Native 0.74
- **TypeScript** — strict mode
- **Expo Router v3** — file-based routing
- **TanStack Query v5** — data fetching & caching
- **Zustand v4** — auth + mission state (persisted via AsyncStorage)
- **React Native Maps** — mission location display & live tracking
- **expo-secure-store** — JWT storage
- **expo-location** — foreground + background GPS
- **expo-notifications** — FCM push notifications
- **expo-camera / expo-document-picker / expo-image-picker** — asset uploads
- **expo-updates** — OTA updates

## Prerequisites

- Node.js 18+
- [Expo CLI](https://docs.expo.dev/get-started/installation/): `npm install -g expo-cli`
- iOS Simulator (Xcode) or Android Emulator (Android Studio)
- [Expo Go](https://expo.dev/client) on a physical device (for quick dev)

## Setup

```bash
cd mobile/pilot-app

# Install dependencies
npm install

# Copy env file and set the backend URL
cp .env.example .env
# Edit .env — set EXPO_PUBLIC_API_URL to your FastAPI backend

# Start the dev server
npx expo start
```

Press `i` for iOS simulator, `a` for Android emulator, or scan the QR code with Expo Go.

## Project Structure

```
app/
  _layout.tsx              Root layout — QueryClient, AuthGuard, NotificationListener
  (auth)/
    login.tsx              LoginScreen — email/password, JWT stored in SecureStore
  (tabs)/
    _layout.tsx            Tab navigator (Home, Missions, Location, Profile)
    index.tsx              HomeScreen — active mission card, quick actions, stats
    missions/
      index.tsx            MissionListScreen — tabs: upcoming/active/past
      [id].tsx             MissionDetailScreen — brief, actions, map, asset upload
    location.tsx           LiveTrackingScreen — GPS map, broadcast toggle, battery/signal
    profile/
      index.tsx            ProfileScreen — pilot info, certifications
      drones.tsx           DroneFleetScreen — list + add drone

src/
  api/
    client.ts              Axios instance — JWT interceptor + auto token refresh
    auth.ts                login, logout, getMe
    missions.ts            getMissions, getMission, updateMissionStatus, uploadMissionAsset
    pilots.ts              getCertifications, getDrones, addDrone, sendLocationPing, uploadCertification
  store/
    authStore.ts           Zustand — user, isAuthenticated (persisted)
    missionStore.ts        Zustand — cachedMissions, activeMission, pendingLocationPings, isTracking
  hooks/
    usePushNotifications.ts  Register + request FCM push token
  types/
    index.ts               Shared TypeScript types
```

## API Endpoints Used

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/v1/auth/token` | Login |
| `GET` | `/api/v1/auth/me` | Current user profile |
| `GET` | `/api/v1/pilots/{id}/missions` | Mission list |
| `GET` | `/api/v1/missions/{id}` | Mission detail |
| `PATCH` | `/api/v1/missions/{id}/status` | Accept / decline / complete |
| `POST` | `/api/v1/missions/{id}/assets` | Upload post-mission deliverable |
| `POST` | `/api/v1/pilots/location` | GPS ping (every 30s during active mission) |
| `GET` | `/api/v1/pilots/{id}/certifications` | Certification list |
| `POST` | `/api/v1/pilots/{id}/certifications` | Upload certification |
| `GET` | `/api/v1/pilots/{id}/drones` | Drone fleet |
| `POST` | `/api/v1/pilots/{id}/drones` | Register new drone |

## Key Features

### Auth
- Email + password login via OAuth2 password flow
- JWT stored in `expo-secure-store` (never AsyncStorage)
- Automatic access token refresh via refresh token on 401

### Offline Resilience
- Mission list cached in Zustand (persisted via AsyncStorage) — visible offline
- Location pings queued locally when offline; flushed automatically when network returns

### Background Location
- `expo-location` foreground + background permissions requested on first use
- GPS ping sent every 30 seconds during active mission; off-screen tracking works via `watchPositionAsync`

### Push Notifications
- FCM token registered via `expo-notifications`
- Notification deep-links to `/(tabs)/missions/{missionId}`
- Android notification channel "missions" configured

### Deep Links
- Scheme: `pilotapp://`
- Notification payload `{ missionId }` triggers navigation to mission detail

## Building for Simulator

```bash
# iOS (requires macOS + Xcode)
npx expo run:ios

# Android
npx expo run:android
```

## OTA Updates

Configured with `expo-updates`. Update URL is set in `app.json`. After publishing:

```bash
npx expo publish
```

## Bundle IDs

| Platform | Bundle ID |
|----------|-----------|
| iOS | `com.uberforpilot.pilotapp` |
| Android | `com.uberforpilot.pilotapp` |

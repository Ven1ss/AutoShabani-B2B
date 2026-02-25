# Capacitor Setup Guide

This guide explains how to wrap your Auto Shabani PWA as a native iOS and Android app using Capacitor.

## Prerequisites

### For iOS Development
- macOS with Xcode installed
- iOS Simulator or physical iOS device
- Apple Developer account (for device deployment)

### For Android Development
- Android Studio installed
- Android SDK configured
- Android Emulator or physical Android device

## Installation Steps

### 1. Install Capacitor Dependencies

```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
```

### 2. Initialize Capacitor (Already Done)

The `capacitor.config.ts` file is already configured with:
- App ID: `com.autoshabani.app`
- App Name: `Auto Shabani`
- Web directory: `dist`

### 3. Build Your Web App

```bash
npm run build
```

### 4. Add Native Platforms

```bash
# Add iOS platform
npx cap add ios

# Add Android platform
npx cap add android
```

### 5. Sync Your Web Code

After any code changes, sync to native projects:

```bash
npx cap sync
```

### 6. Open and Run in Native IDEs

#### iOS:
```bash
npx cap open ios
```
- Opens Xcode
- Select a simulator or device
- Click Run button

#### Android:
```bash
npx cap open android
```
- Opens Android Studio
- Select an emulator or device  
- Click Run button

## Live Reload During Development

For faster development, you can use live reload:

1. Get your local IP address
2. Update `capacitor.config.ts`:
```typescript
server: {
  url: 'http://YOUR_LOCAL_IP:8080',
  cleartext: true
}
```
3. Run `npm run dev` on your computer
4. Run `npx cap sync` and launch the app
5. Changes will reflect immediately without rebuilding

**Remember to remove the server config before production builds!**

## Building for Production

### iOS Production Build:
1. Open in Xcode: `npx cap open ios`
2. Set up signing & capabilities
3. Archive the app (Product → Archive)
4. Submit to App Store Connect

### Android Production Build:
1. Open in Android Studio: `npx cap open android`
2. Build → Generate Signed Bundle/APK
3. Follow the signing wizard
4. Upload to Google Play Console

## Common Issues

### iOS Build Fails
- Ensure Xcode is up to date
- Check signing certificates
- Clean build folder (Product → Clean Build Folder)

### Android Build Fails
- Check SDK versions in `android/variables.gradle`
- Sync Gradle files
- Invalidate caches (File → Invalidate Caches/Restart)

### App Shows Blank Screen
- Ensure you ran `npm run build` before `npx cap sync`
- Check `capacitor.config.ts` webDir is set to `dist`
- Clear app data and reinstall

## App Icons and Splash Screens

Generate icons for all platforms:

```bash
npm install -g @capacitor/assets
npx capacitor-assets generate
```

Place your icon at `resources/icon.png` (1024x1024)
Place your splash at `resources/splash.png` (2732x2732)

## Testing on Physical Devices

### iOS:
- Connect iPhone via USB
- Select it in Xcode devices
- Trust the developer certificate on device

### Android:
- Enable Developer Mode on device
- Enable USB Debugging
- Connect via USB
- Allow USB debugging when prompted

## Resources

- [Capacitor Documentation](https://capacitorjs.com/docs)
- [iOS Deployment Guide](https://capacitorjs.com/docs/ios)
- [Android Deployment Guide](https://capacitorjs.com/docs/android)

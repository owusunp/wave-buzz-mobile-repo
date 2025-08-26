# Profile Deep Linking Test Guide

## Overview

This guide helps you test the profile deep linking functionality that was just implemented.

## What Was Implemented

### 1. Deep Linking Service Updates

- ✅ Fixed bug in `processURL` method (username variable was undefined)
- ✅ Added profile URL generation with `generateProfileURL(username)`
- ✅ Profile deep links are processed correctly

### 2. Profile Popup Updates

- ✅ Added Share button to all action button states
- ✅ Added `handleShareProfile` function with OTEL tracing
- ✅ Added proper imports (Share, Platform, deepLinking, useAlert)
- ✅ Added share button styles (`actionShareButton`, `actionShareButtonText`)

### 3. App Configuration Updates

- ✅ Updated `app.json` to include `/profile` paths in intentFilters
- ✅ Updated `app/index.js` to handle profile deep links via ProfilePopup
- ✅ Added ProfilePopup state management and component rendering

## Testing Steps

### 1. Test Profile Sharing

1. Open the app and navigate to any profile (friend's profile, etc.)
2. Click the "Share" button in the action buttons
3. Verify that the native share sheet opens
4. Verify that the share message includes the profile URL
5. Check that the URL format is: `https://wave.buzz/profile/{username}`

### 2. Test Deep Link Opening

1. Share a profile link using the share button
2. Copy the generated URL
3. Open the URL in a browser or messaging app
4. Verify that:
   - If the app is installed: Opens the app and shows the profile popup
   - If the app is not installed: Shows the website with download links

### 3. Test Direct Deep Link

1. Create a test URL: `https://wave.buzz/profile/testuser`
2. Open this URL on a device with the app installed
3. Verify that the app opens and shows the profile popup for "testuser"

### 4. Test App Links (Android)

1. On Android device, go to Settings > Apps > Wave Buzz > App links
2. Verify that `wave.buzz` and `wavecampus.net` are listed
3. Test opening a profile link from Chrome or other apps

### 5. Test Universal Links (iOS)

1. On iOS device, test opening profile links from:
   - Safari browser
   - Messages app
   - Mail app
   - Any other app that supports Universal Links

## Expected Behavior

### When Sharing a Profile:

- ✅ Share button appears in all profile popup states
- ✅ Native share sheet opens with:
  - Title: "Check out [Name]'s profile!"
  - Message: "Check out [Name]'s profile on Wave Buzz!"
  - URL: `https://wave.buzz/profile/{username}`
- ✅ OTEL tracing logs the share action

### When Opening a Profile Link:

- ✅ App opens (if installed)
- ✅ Profile popup appears with the correct user's profile
- ✅ Profile popup shows user's:
  - Profile photo
  - Name and username
  - College
  - Friends count
  - Crew memberships
  - Favorite events
  - Purchased events
  - Hosted events

### When App is Not Installed:

- ✅ Website opens with profile information
- ✅ Download links for iOS and Android are shown
- ✅ User can download and install the app

## Debugging

### Check Console Logs:

- Look for "🔗 Deep link to profile:" messages
- Look for "👤 Handling profile link:" messages
- Look for "✅ Profile shared successfully" messages

### Common Issues:

1. **Profile popup doesn't open**: Check if `showProfilePopup` state is being set
2. **Share button doesn't work**: Check if `handleShareProfile` is being called
3. **Deep link doesn't work**: Check if intentFilters are properly configured
4. **URL generation fails**: Check if `generateProfileURL` is working

## Files Modified:

- `app/services/deepLinking.js` - Fixed profile URL processing
- `app/popups/profile/profile.js` - Added share functionality
- `app.json` - Added profile paths to intentFilters
- `app/index.js` - Added profile popup handling

## Next Steps:

1. Test on both iOS and Android devices
2. Test with real profile data
3. Verify Open Graph metadata on website for rich previews
4. Test with different profile states (friends, not friends, etc.)

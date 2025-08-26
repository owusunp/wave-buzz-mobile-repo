# ShareEventModal - Platform-Specific Implementation

This directory contains platform-specific implementations of the ShareEventModal component.

## Files Structure

```
shareEvent.js                 # Main entry point (backward compatibility)
ShareEventModal.js           # Platform selector component
ShareEventModal.ios.js       # iOS implementation (bottom sheet modal)
ShareEventModal.android.js   # Android implementation (full-page screen)
```

## Platform Differences

### iOS Implementation (`ShareEventModal.ios.js`)
- **UI Pattern**: Bottom sheet modal that slides up from the bottom
- **Behavior**: 
  - Swipe-to-dismiss functionality with `PanResponder`
  - Animated entrance/exit transitions
  - Modal overlay with background blur
  - Maintains original design and animations

### Android Implementation (`ShareEventModal.android.js`)
- **UI Pattern**: Full-page screen overlay
- **Behavior**:
  - Hardware back button support with `BackHandler`
  - Full-screen layout with `StyleSheet.absoluteFillObject`
  - Direct content rendering without modal wrapper
  - Enhanced back button with visual feedback (activeOpacity, hitSlop, styling)

## Usage

Import and use the component normally - platform selection is automatic:

```javascript
import ShareEventPopup from "./shareEvent";

// or

import ShareEventModal from "./ShareEventModal";

// Component automatically renders the correct platform-specific version
<ShareEventModal
  visible={visible}
  onClose={onClose}
  eventId={eventId}
  eventTitle={eventTitle}
  eventDate={eventDate}
  headerPhoto={headerPhoto}
  navigation={navigation}
/>
```

## Key Implementation Details

- **Platform Detection**: Uses `Platform.OS` to conditionally render iOS or Android components
- **Shared Logic**: Both implementations maintain identical functionality and API
- **Styling**: Platform-specific styling optimized for each platform's design patterns
- **Performance**: Removed `ScrollView` wrapper on Android to avoid VirtualizedList nesting warnings

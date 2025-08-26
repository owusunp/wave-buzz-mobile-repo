# GetTicketsModal Platform-Specific Implementation

## Overview

The GetTicketsModal component now has platform-specific implementations to provide the best user experience on each platform:

- **iOS**: Bottom sheet modal with slide-up animation (preserves existing behavior)
- **Android**: Full-page modal that slides in from the right

## File Structure

```
app/details/event/
├── GetTicketsModal.js          # Main entry point with platform detection
├── GetTicketsModal.ios.js      # iOS-specific implementation (bottom sheet)
├── GetTicketsModal.android.js  # Android-specific implementation (full page)
├── event.js                    # Updated to use GetTicketsModal component
└── README-GetTicketsModal.md   # This documentation
```

## Usage

The GetTicketsModal is now used as a component in event.js instead of the inline renderTicketPopup function:

```javascript
import GetTicketsModal from './GetTicketsModal';

// Usage in event.js
<GetTicketsModal
    visible={showTicketPopup}
    onClose={handleCloseTicketPopup}
    theme={theme}
    getContrastingColor={getContrastingColor}
    isPaidEvent={isPaidEvent}
    hasGlobalCartItems={hasGlobalCartItems}
    getGlobalCartTotal={getGlobalCartTotal}
    getDiscountAmount={getDiscountAmount}
    getGlobalDiscountedTotal={getGlobalDiscountedTotal}
    getGlobalCartItemCount={getGlobalCartItemCount}
    getCartItemsByEvent={getCartItemsByEvent}
    renderCrewBuySection={renderCrewBuySection}
    isCrewBuyEnabled={isCrewBuyEnabled}
    renderTicketOptionsForPopup={renderTicketOptionsForPopup}
    renderCouponSection={renderCouponSection}
    renderCartSummary={renderCartSummary}
    handleCheckout={handleCheckout}
    checkoutLoading={checkoutLoading}
/>;
```

## Key Differences

### iOS Implementation (GetTicketsModal.ios.js)

- Uses `Modal` with slide-up animation from bottom
- Bottom sheet design with backdrop
- Height set to 85% of screen
- Preserves existing iOS user experience
- Semi-transparent background overlay

### Android Implementation (GetTicketsModal.android.js)

- Full-page modal with slide animation from right
- Header with back button (similar to other Android screens)
- Uses `TransparentSafeAreaView` for proper safe area handling
- Better use of screen real estate
- Native Android navigation patterns
- Fixed footer with checkout button

## Shared Functionality

Both implementations share the same:

- Props interface - accepts all the same parameters
- Render functions from event.js (crew buy, tickets, coupons, cart summary)
- Checkout logic and state management
- Theme and styling consistency

## Benefits

1. **Platform Consistency**: Each platform follows its native design patterns
2. **Better UX**: iOS users get familiar bottom sheet, Android users get full-page experience
3. **Maintainability**: Shared logic through consistent props interface
4. **Cleaner Code**: Extracted modal logic from main event component
5. **Future-proof**: Easy to add platform-specific features as needed

## Migration Notes

- Removed the `renderTicketPopup()` function from event.js
- All ticket modal logic is now encapsulated in separate components
- No changes needed to the main event functionality
- All existing styles and behavior preserved for iOS
- Enhanced experience for Android users

# Custom Alert System

A beautiful, customizable alert system for your React Native app that provides a consistent user experience across the platform.

## Features

- 🎨 Beautiful animated alerts that slide up from the bottom
- 🌟 Blur effect background for modern iOS-like appearance
- 🎯 Multiple alert types: `success`, `error`, `warning`, `info`
- 🔧 Fully customizable buttons with different styles
- 📱 Responsive design that works on all screen sizes
- 🎭 Smooth animations and transitions
- 🎨 Integrates with your existing font system
- 🚀 Easy to use throughout your app with context provider
- 👆 **Swipe down to dismiss** - Users can swipe down on the alert to close it
- ❌ **Close button** - Convenient X button in the top-right corner
- 🎪 **Interactive gestures** - Natural iOS-like dismissal patterns

## Installation

The alert system is already integrated into your app. It uses `expo-blur` which is already in your dependencies.

## Usage

### Basic Setup

The `AlertProvider` is already wrapped around your app in `app/index.js`, so you can use alerts from any component.

### In Your Components

```javascript
import { useAlert } from "../components/alerts";

function MyComponent() {
  const {
    showAlert,
    showSuccess,
    showError,
    showWarning,
    showInfo,
    showConfirmation,
  } = useAlert();

  // Your component logic
}
```

### Simple Alerts

```javascript
// Success alert
showSuccess("Success!", "Your action was completed successfully.");

// Error alert
showError("Error", "Something went wrong. Please try again.");

// Warning alert
showWarning("Warning", "This action may have consequences.");

// Info alert
showInfo("Information", "Here's some helpful information.");
```

### Custom Alert with Buttons

```javascript
showAlert({
  title: "Custom Alert",
  message: "This is a custom alert with multiple buttons.",
  type: "warning",
  buttons: [
    {
      text: "Cancel",
      style: "cancel",
      onPress: () => console.log("Cancelled"),
    },
    {
      text: "Save",
      style: "default",
      onPress: () => console.log("Saved"),
    },
    {
      text: "Delete",
      style: "destructive",
      onPress: () => console.log("Deleted"),
    },
  ],
});
```

### Confirmation Dialog

```javascript
showConfirmation(
  "Delete Item",
  "Are you sure you want to delete this item?",
  () => {
    // User confirmed
    console.log("Item deleted");
  },
  () => {
    // User cancelled
    console.log("Cancelled");
  },
);
```

## Alert Types

### Success (`success`)

- Green checkmark icon
- Used for successful operations
- Default button: yellow background

### Error (`error`)

- Red alert circle icon
- Used for errors and failures
- Default button: yellow background

### Warning (`warning`)

- Orange warning icon
- Used for warnings and confirmations
- Default button: yellow background

### Info (`info`)

- Blue information icon
- Used for general information
- Default button: yellow background

## Button Styles

### Default

- Yellow background (`#ffbe2e`)
- Black text
- Used for primary actions

### Cancel

- Transparent background with border
- White text
- Used for cancel actions

### Destructive

- Red background (`#ff6b6b`)
- White text
- Used for destructive actions like delete

## API Reference

### `useAlert()` Hook

Returns an object with the following methods:

#### `showAlert(options)`

Shows a custom alert with full control over all options.

```javascript
showAlert({
  title: string,           // Alert title
  message: string,         // Alert message
  type?: 'success' | 'error' | 'warning' | 'info', // Default: 'info'
  buttons?: Array<{        // Default: [{ text: 'OK' }]
    text: string,
    style?: 'default' | 'cancel' | 'destructive',
    onPress?: () => void
  }>,
  onDismiss?: () => void   // Called when alert is dismissed
})
```

#### `showSuccess(title, message, buttons?, onDismiss?)`

Quick method for success alerts.

#### `showError(title, message, buttons?, onDismiss?)`

Quick method for error alerts.

#### `showWarning(title, message, buttons?, onDismiss?)`

Quick method for warning alerts.

#### `showInfo(title, message, buttons?, onDismiss?)`

Quick method for info alerts.

#### `showConfirmation(title, message, onConfirm, onCancel)`

Quick method for confirmation dialogs with "Cancel" and "Confirm" buttons.

#### `hideAlert()`

Manually hide the current alert.

## Migration from React Native Alert

If you're migrating from React Native's built-in `Alert.alert()`:

### Before:

```javascript
import { Alert } from "react-native";

Alert.alert("Error", "Something went wrong", [
  { text: "OK", onPress: () => console.log("OK") },
]);
```

### After:

```javascript
import { useAlert } from "../components/alerts";

const { showError } = useAlert();

showError("Error", "Something went wrong", [
  { text: "OK", onPress: () => console.log("OK") },
]);
```

## Examples

See `app/components/alerts/examples.js` for comprehensive usage examples.

## Styling

The alert system uses your existing font system through `getFont()` and follows your app's design language with:

- Dark theme colors
- Blur effects
- Smooth animations
- Consistent spacing and typography

## Interactive Features

### Swipe to Dismiss

Users can swipe down on the alert to dismiss it naturally. The alert will:

- Follow the finger during the swipe gesture
- Dismiss if swiped down more than 100px
- Spring back to position if the swipe isn't far enough
- Only respond to downward swipes (upward swipes are ignored)

### Close Button

A convenient close button (X) appears in the top-right corner of every alert:

- Semi-transparent background for subtle appearance
- Proper touch target size (32x32px) for accessibility
- Smooth press animation with `activeOpacity`

### Visual Indicators

- **Swipe Handle**: A small bar at the top indicates the alert can be swiped
- **Close Button**: Always visible and accessible in the top-right corner
- **Smooth Animations**: All interactions use native animations for 60fps performance

## Notes

- Alerts automatically dismiss when buttons are pressed
- Users can dismiss alerts by swiping down or tapping the close button
- Only one alert can be shown at a time
- Alerts are responsive and work on all screen sizes
- The system integrates seamlessly with your existing navigation and state management
- All gestures use native animations for optimal performance

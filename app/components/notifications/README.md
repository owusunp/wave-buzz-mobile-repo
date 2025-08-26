# Notification Navigation System

This system handles navigation when users tap on push notifications in your React Native app.

## How It Works

When a user taps on a push notification, the system extracts the `navigate_to` and `params` from the notification payload and navigates to the appropriate screen.

## Notification Payload Format

Your backend should send notifications with this structure:

```json
{
  "type":notification",
title:Friend Request",message:  have a new friend request from waveon#9054,
navigate_to": "friend_requests",
 params":[object Object]
    request_id": 123  sender_username:waveon#954
   request_type:friend_request,status": "pending"
  }
}
```

## Supported Navigation Targets

| `navigate_to` Value | Description                          | Required Params |
| ------------------- | ------------------------------------ | --------------- |
| `friend_requests`   | Navigate to friend requests screen   | None            |
| `crew_invites`      | Navigate to crew invites in requests | None            |
| `crew_details`      | Navigate to crew details screen      | `crew_id`       |
| `crew_chat`         | Navigate to crew chat conversation   | `crew_id`       |
| `messages`          | Navigate to messages screen          | None            |
| `event_details`     | Navigate to event details screen     | `event_id`      |
| `profile`           | Navigate to profile tab              | None            |
| `home`              | Navigate to home tab                 | None            |
| `cart`              | Navigate to cart screen              | Optional        |
| `tickets`           | Navigate to tickets screen           | Optional        |
| `favorites`         | Navigate to favorites screen         | Optional        |
| `campus`            | Navigate to campus screen            | Optional        |
| `account_status`    | Navigate to account status screen    | Optional        |
| `manage_profile`    | Navigate to manage profile screen    | Optional        |
| `social_discover`   | Navigate to social discover section  | None            |
| `social_surf`       | Navigate to social surf section      | None            |

## Examples

### Friend Request Notification

```json
{
  "type": "notification",
  "title": "Friend Request",
  "message": "You have a new friend request from waveon#9054",
  "navigate_to": "friend_requests",
  "params": {
    "request_id": 123,
    "sender_username": "waveon#954",
    "request_type": "friend_request",
    "status": "pending"
  }
}
```

### Crew Invite Notification

```json
{
  "type": "notification",
  "title": "Crew Invite",
  "message": "Edmund invited you to join Ride or Die",
  "navigate_to": "crew_invites",
  "params": {
    "crew_id": "015f3ea2-666b-4b6b-9824-7d29b960f11c",
    "crew_name": "Ride or Die",
    "sender_name": "Edmund",
    "request_id": "a220d6ca-8d57-4fa2-98fd-5e8358b44e5b",
    "notification_type": "crew_invite",
    "status": "pending",
    "profile_photo": "https://cdn.waveoncampus.com/profile/profile-pictures/CDB02FCF-7157-4EBA-A71E-B945F4A77228.jpg"
  }
}
```

### Crew Member Joined Notification

```json
{
  "type": "notification",
  "title": "New Crew Member!",
  "message": "Michael joined OAK Brothers",
  "navigate_to": "crew_details",
  "params": {
    "crew_id": "929f5fbe-70b5-469f-8996-791aad577af5",
    "crew_name": "OAK Brothers",
    "new_member_name": "Michael",
    "page": "crew_details",
    "target_screen": "crew_details/929f5fbe-70b5-469f-8996-791aad577af5",
    "notification_type": "crew_member_joined",
    "profile_photo": "https://cdn.waveoncampus.com/profile/profile-pictures/CDB02FCF-7157-4EBA-A71E-B945F4A77228.jpg"
  }
}
```

### Crew Chat Message Notification

```json
{
  "type": "notification",
  "title": "New message in Young Dreamers",
  "message": "Edmund: Wossop Lartey",
  "navigate_to": "crew_chat",
  "params": {
    "crew_id": "467282b7-15b9-4bbb-9b89-df06845dc16b",
    "crew_name": "Young Dreamers",
    "sender_username": "edmund#5107",
    "sender_name": "Edmund",
    "message_preview": "Wossop Lartey",
    "message_id": "13cd82c9-bebe-49e8-80bb-c9643752af50",
    "page": "crew_chat",
    "target_screen": "crew_chat/467282b7-15b9-4bbb-9b89-df06845dc16b",
    "profile_photo": "https://cdn.waveoncampus.com/profile/profile-pictures/CDB02FCF-7157-4EBA-A71E-B945F4A77228.jpg",
    "sender_profile_photo": "https://cdn.waveoncampus.com/profile/profile-pictures/CDE7C11B-E48A-49AF-AC08-3E02311C9EA2.jpg"
  }
}
```

### Event Details Notification

```json
{
  "type":notification",title:Event Reminder",
message": Your event starts in 30tes!",
navigate_to": event_details",
 params:[object Object]
  event_id":456,
   event_title": "Campus Party,
    event_time: 2024-115T20:000}
```

### Message Notification

```json
{
  "type":notification,
  tle: New Message",message: have a new message from John",
navigate_to: ssages",
 params": [object Object]   sender_id": 789,
  sender_name:John Doe"
  }
}
```

## Implementation Details

The system consists of:

1ficationNavigation.js`** - Main navigation handler2*`App.js`** - Sets up notification listeners
3. **`app/index.js`\*\* - Provides navigation methods

### Key Functions

- `setNavigationRef(ref)` - Sets the navigation reference
- `handleNotificationNavigation(data)` - Handles navigation based on payload
- `processNotificationResponse(response)` - Processes notification response

## Debugging

The system includes comprehensive logging:

- ✅ Success messages for successful navigation
- ⚠️ Warning messages for missing data or unknown targets
- ❌ Error messages for exceptions
- 📋 Available navigation targets when unknown target is used

Check the console logs to see what's happening when notifications are tapped.

## Adding New Navigation Targets

To add a new navigation target:
1 Add a new case in `handleNotificationNavigation()` in `notificationNavigation.js` 2. Update the documentation in this README 3. Test with a sample notification payload

Example:

```javascript
case "new_screen:
  navigationRef.navigate("NewScreen", params);
  console.log("✅ Navigated to new screen");
  break;
```

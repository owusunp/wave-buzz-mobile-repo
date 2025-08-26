/**
 * Notification Navigation Handler
 *
 * This module handles navigation based on push notification payloads.
 * It provides a clean interface for navigating to specific screens
 * when users tap on notifications.
 */

// Global navigation reference
let navigationRef = null;

/**
 * Set the navigation reference for notification handling
 * @param {Object} ref - Navigation object with navigation methods
 */
export const setNavigationRef = (ref) => {
  navigationRef = ref;
  console.log("✅ Navigation reference set for notification handling");
};

/**
 * Check if navigation is ready
 * @returns {boolean} True if navigation is ready
 */
const isNavigationReady = () => {
  return (
    navigationRef &&
    typeof navigationRef.switchToTab === "function" &&
    typeof navigationRef.setSocialTabs === "function" &&
    typeof navigationRef.navigate === "function"
  );
};

/**
 * Handle navigation based on notification payload
 * @param {Object} notificationData - The notification payload data
 */
export const handleNotificationNavigation = (notificationData) => {
  if (!isNavigationReady()) {
    console.log("⚠️ Navigation not ready yet, queuing navigation for later");
    // Queue the navigation for when navigation becomes ready
    setTimeout(() => {
      if (isNavigationReady()) {
        console.log("🔄 Retrying navigation now that navigation is ready");
        handleNotificationNavigation(notificationData);
      } else {
        console.log("❌ Navigation still not ready after retry");
      }
    }, 1000); // Retry after 1 second
    return;
  }

  try {
    const { navigate_to, params } = notificationData;

    if (!navigate_to) {
      console.log("⚠️ No navigate_to specified in notification data");
      return;
    }

    console.log("🔔 Handling notification navigation:", {
      navigate_to,
      params,
    });

    switch (navigate_to) {
      case "friend_requests":
        // Support friend request accepted: go to Surf/Friends section
        if (params?.request_type === "friend_request_accepted") {
          navigationRef.switchToTab("social");
          navigationRef.setSocialTabs("happening", "Friends");
          console.log(
            "✅ Navigated to Surf Friends after friend request accepted",
          );
        } else {
          // Default: go to Requests sub-tab
          navigationRef.switchToTab("social");
          navigationRef.setSocialTabs("inbox", "Requests");
          setTimeout(() => {
            global.triggerRequestsRefresh = true;
            console.log("🔔 Triggered background refresh for friend requests");
          }, 500);
          console.log("✅ Navigated to friend requests");
        }
        break;

      case "crew_invites":
        // Navigate to social tab, then to inbox tab, then to requests sub-tab
        navigationRef.switchToTab("social");
        navigationRef.setSocialTabs("inbox", "Requests");
        setTimeout(() => {
          global.triggerRequestsRefresh = true;
          console.log("🔔 Triggered background refresh for crew invites");
        }, 500);
        console.log("✅ Navigated to crew invites in requests");
        break;

      case "crew_details":
        // Navigate to crew details screen with members tab
        if (params && params.crew_id) {
          navigationRef.navigate("CrewDetails", {
            crewId: params.crew_id,
            initialTab: "members", // Start on members tab
            ...params,
          });
          console.log("✅ Navigated to crew details (members tab)");
        } else {
          console.log("⚠️ Crew details navigation requires crew_id in params");
        }
        break;

      case "crew_chat":
        // Navigate to crew details screen with conversation tab
        if (params && params.crew_id) {
          navigationRef.navigate("CrewDetails", {
            crewId: params.crew_id,
            initialTab: "conversation", // Start on conversation tab
            ...params,
          });
          console.log("✅ Navigated to crew chat (conversation tab)");
        } else {
          console.log("⚠️ Crew chat navigation requires crew_id in params");
        }
        break;

      case "messages":
        // Navigate to social tab, then to inbox tab, then to messages sub-tab
        navigationRef.switchToTab("social");
        navigationRef.setSocialTabs("inbox", "Messages");
        console.log("✅ Navigated to messages");
        break;

      case "event_details":
        // Navigate to event details with params
        if (params && params.event_id) {
          navigationRef.navigate("EventDetails", {
            eventId: params.event_id,
            ...params,
          });
          console.log("✅ Navigated to event details");
        } else {
          console.log(
            "⚠️ Event details navigation requires event_id in params",
          );
        }
        break;

      case "profile":
        // Navigate to profile tab
        navigationRef.switchToTab("profile");
        console.log("✅ Navigated to profile");
        break;

      case "home":
        // Navigate to home tab
        navigationRef.switchToTab("home");
        console.log("✅ Navigated to home");
        break;

      case "cart":
        // Navigate to cart screen
        navigationRef.navigate("Cart", params);
        console.log("✅ Navigated to cart");
        break;

      case "tickets":
      case "wavepass":
        // Navigate to Tickets screen
        navigationRef.navigate("Tickets", params);
        console.log("✅ Navigated to Tickets");
        break;

      case "favorites":
        // Navigate to favorites screen
        navigationRef.navigate("Favorites", params);
        console.log("✅ Navigated to favorites");
        break;

      case "campus":
        // Navigate to campus screen
        navigationRef.navigate("Campus", params);
        console.log("✅ Navigated to campus");
        break;

      case "account_status":
        // Navigate to account status screen
        navigationRef.navigate("AccountStatus", params);
        console.log("✅ Navigated to account status");
        break;

      case "manage_profile":
        // Navigate to manage profile screen
        navigationRef.navigate("ManageProfile", params);
        console.log("✅ Navigated to manage profile");
        break;

      case "social_discover":
        // Navigate to social tab, discover section
        navigationRef.switchToTab("social");
        navigationRef.setSocialTabs("discover", "Friends");
        console.log("✅ Navigated to social discover");
        break;

      case "message_conversation": {
        // Switch to social tab and inbox/messages
        navigationRef.switchToTab("social");
        navigationRef.setSocialTabs("inbox", "Messages");

        // Extract sender info from params
        const {
          sender_username,
          sender_name,
          message_preview,
          event_id,
          event_title,
          sender_profile_photo,
        } = params || {};

        // Split sender_name into first and last name if possible
        let first_name = sender_name || "";
        let last_name = "";
        if (sender_name && sender_name.includes(" ")) {
          [first_name, ...rest] = sender_name.split(" ");
          last_name = rest.join(" ");
        }

        // Construct message object for MessageScreen
        const messageObj = {
          username: sender_username,
          first_name,
          last_name,
          profile_photo: sender_profile_photo || undefined,
          // Optionally add event_id, event_title, message_preview if needed
        };

        // Navigate to the Message screen with the constructed message object
        setTimeout(() => {
          navigationRef.navigate("Message", { message: messageObj });
          console.log(
            "✅ Navigated to MessageScreen for conversation with",
            sender_username,
          );
        }, 300); // slight delay to ensure tab switch

        break;
      }

      case "social_surf":
        // Navigate to social tab, surf section
        navigationRef.switchToTab("social");
        navigationRef.setSocialTabs("happening", "Friends");
        console.log("✅ Navigated to social surf");
        break;

      case "social_surf_friends":
        // Explicit navigation to Surf/Friends section (future payloads)
        navigationRef.switchToTab("social");
        navigationRef.setSocialTabs("happening", "Friends");
        console.log("✅ Navigated to Surf Friends (explicit case)");
        break;

      case "surf_post_details":
        // Navigate to For You tab and scroll to the specific surf post
        navigationRef.switchToTab("social");
        navigationRef.setSocialTabs("forYou", "Friends");
        if (params && params.post_id) {
          navigationRef.navigate("ForYou", {
            postId: params.post_id,
            ...params,
          });
          console.log(
            "✅ Navigated to For You and scrolled to surf post",
            params.post_id,
          );
        } else {
          console.log(
            "⚠️ surf_post_details navigation requires post_id in params",
          );
        }
        break;

      default:
        console.log("⚠️ Unknown navigation target:", navigate_to);
        console.log("📋 Available navigation targets:");
        console.log("  - friend_requests: Navigate to friend requests");
        console.log("  - crew_invites: Navigate to crew invites in requests");
        console.log(
          "  - crew_details: Navigate to crew details (requires crew_id in params)",
        );
        console.log(
          "  - crew_chat: Navigate to crew chat conversation (requires crew_id in params)",
        );
        console.log("  - messages: Navigate to messages");
        console.log(
          "  - event_details: Navigate to event details (requires event_id in params)",
        );
        console.log("  - profile: Navigate to profile tab");
        console.log("  - home: Navigate to home tab");
        console.log("  - cart: Navigate to cart screen");
        console.log("  - wavepass: Navigate to WAVE Pass screen");
        console.log("  - favorites: Navigate to favorites screen");
        console.log("  - campus: Navigate to campus screen");
        console.log("  - account_status: Navigate to account status screen");
        console.log("  - manage_profile: Navigate to manage profile screen");
        console.log("  - social_discover: Navigate to social discover section");
        console.log("  - social_surf: Navigate to social surf section");
        console.log(
          "  - surf_post_details: Navigate to For You and scroll to surf post (requires post_id in params)",
        );

        // Default to home
        navigationRef.switchToTab("home");
        console.log("✅ Defaulted to home tab");
        break;
    }
  } catch (error) {
    console.error("❌ Error handling notification navigation:", error);
    console.error("Error details:", error.message);
    console.error("Stack trace:", error.stack);
  }
};

/**
 * Process notification response and extract navigation data
 * @param {Object} response - The notification response object
 */
export const processNotificationResponse = (response) => {
  try {
    // Validate response structure
    if (!response) {
      console.log("⚠️ No notification response provided");
      return;
    }

    // Extract notification data from the response
    const notificationData = response?.notification?.request?.content?.data;

    if (notificationData) {
      console.log("🔔 Processing notification data:", notificationData);
      handleNotificationNavigation(notificationData);
    } else {
      console.log("⚠️ No notification data found in response");
      console.log("Response structure:", JSON.stringify(response, null, 2));
    }
  } catch (error) {
    console.error("❌ Error processing notification response:", error);
    console.error("Error details:", error.message);
    console.error("Stack trace:", error.stack);
  }
};

/**
 * Get the current navigation reference
 * @returns {Object|null} The navigation reference
 */
export const getNavigationRef = () => {
  return navigationRef;
};

/**
 * Test function to simulate notification navigation (for debugging)
 * @param {string} navigate_to - The navigation target
 * @param {Object} params - Optional parameters
 */
export const testNotificationNavigation = (navigate_to, params = {}) => {
  console.log("🧪 Testing notification navigation:", { navigate_to, params });
  handleNotificationNavigation({ navigate_to, params });
};

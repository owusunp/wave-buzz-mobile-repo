import { Linking } from "react-native";
import * as WebBrowser from "expo-web-browser";

class DeepLinkingService {
  constructor() {
    this.initialURL = null;
    this.isInitialized = false;
  }

  async initialize() {
    if (this.isInitialized) return;

    try {
      const initialURL = await Linking.getInitialURL();
      if (initialURL) {
        this.initialURL = initialURL;
        console.log("Initial URL:", initialURL);
      }

      Linking.addEventListener("url", this.handleDeepLink.bind(this));

      this.isInitialized = true;
      console.log("DeepLinkingService initialized successfully.");
    } catch (error) {
      console.error("Failed to initialize DeepLinkingService:", error);
    }
  }

  handleDeepLink(event) {
    const { url } = event;
    console.log("Deep link received:", url);
    this.processURL(url);
  }

  processURL(url) {
    if (!url) return;

    try {
      const urlObj = new URL(url);
      const path = urlObj.pathname;
      const params = urlObj.searchParams;

      console.log("🔍 Processing URL:", {
        path,
        params: Object.fromEntries(params),
      });

      if (path.startsWith("/event/")) {
        const eventId = path.split("/event/")[1];
        this.handleEventLink(eventId, params);
      } else if (path.startsWith("/profile/")) {
        const username = path.split("/profile/")[1];
        this.handleProfileLink(username, params);
      } else {
        console.log("❌ Unknown URL path:", path);
      }
    } catch (error) {
      console.error("❌ Error processing URL:", error);
    }
  }

  handleEventLink(eventId, params) {
    if (this.onEventLink) {
      this.onEventLink(eventId, params);
    }
  }

  handleProfileLink(username, params) {
    console.log("👤 Handling profile link:", username);
    if (this.onProfileLink) {
      this.onProfileLink(username, params);
    }
  }

  setEventLinkCallback(callback) {
    this.onEventLink = callback;
  }

  setProfileLinkCallback(callback) {
    this.onProfileLink = callback;
  }

  generateEventURL(eventId, eventTitle = "") {
    const baseUrl = "https://wave.buzz";
    const encodedTitle = encodeURIComponent(eventTitle);
    return `${baseUrl}/event/${eventId}?title=${encodedTitle}`;
  }

  generateProfileURL(username) {
    const baseURL = "https://wave.buzz";
    return `${baseURL}/profile/${username}`;
  }

  async openInBrowser(url) {
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch (error) {
      console.error("Failed to open URL in browser:", error);
    }
  }

  cleanup() {
    Linking.removeAllListeners("url");
    this.isInitialized = false;
  }
}

export default new DeepLinkingService();

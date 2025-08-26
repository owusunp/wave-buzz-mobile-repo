import axios from "axios";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// --- Constants ---
const AUTH_TOKEN_KEY = "auth_token";
const REFRESH_TOKEN_KEY = "refresh_token";
const API_CONFIG = {
  baseURL: "https://wavecampus.net/waveYourCampusAPIFromOAK/",
  timeout: 120000,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
  },
  params: { platform: "mobile" },
};

// --- Helper Functions ---
const getBaseUrl = () => API_CONFIG.baseURL;

// Secure storage helpers using Expo SecureStore
const storageHelpers = {
  get: async (key) => {
    try {
      const value = await SecureStore.getItemAsync(key);
      return value;
    } catch (error) {
      console.error(`Error retrieving ${key}:`, error);
      return null;
    }
  },
  set: async (key, value) => {
    try {
      await SecureStore.setItemAsync(key, value, {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK, // iOS only - ensures data is accessible after first unlock
      });
      return true;
    } catch (error) {
      console.error(`Error saving ${key}:`, error);
      return false;
    }
  },
  remove: async (key) => {
    try {
      await SecureStore.deleteItemAsync(key);
      return true;
    } catch (error) {
      console.error(`Error deleting ${key}:`, error);
      return false;
    }
  },
};

// Token helpers
const getAuthToken = () => storageHelpers.get(AUTH_TOKEN_KEY);
const setAuthToken = (token) => storageHelpers.set(AUTH_TOKEN_KEY, token);
const removeAuthToken = () => storageHelpers.remove(AUTH_TOKEN_KEY);
const getRefreshToken = () => storageHelpers.get(REFRESH_TOKEN_KEY);
const setRefreshToken = (token) => storageHelpers.set(REFRESH_TOKEN_KEY, token);
const removeRefreshToken = () => storageHelpers.remove(REFRESH_TOKEN_KEY);

// --- Axios Setup ---
const apiClient = axios.create({
  ...API_CONFIG,
  validateStatus: (status) => status >= 200 && status < 400,
});

// Request interceptor
apiClient.interceptors.request.use(
  async (config) => {
    const token = await getAuthToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error),
);

// Response interceptor with token refresh
let refreshPromise = null;
let lastTokenRefresh = 0;

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = (async () => {
            const refreshToken = await getRefreshToken();
            if (refreshToken) {
              const response = await axios.post(
                `${API_CONFIG.baseURL}auth/token/refresh`,
                { refresh: refreshToken },
                {
                  headers: {
                    "Content-Type": "application/json",
                  },
                },
              );
              if (response.data?.access) {
                await setAuthToken(response.data.access);
                if (response.data.refresh)
                  await setRefreshToken(response.data.refresh);
                lastTokenRefresh = Date.now();
                return response.data.access;
              }
            }
            throw new Error("No refresh token or refresh failed");
          })();
          refreshPromise.finally(() => {
            refreshPromise = null;
          });
        }
        const newToken = await refreshPromise;
        if (newToken) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return axios(originalRequest);
        }
      } catch (refreshError) {
        await removeAuthToken();
        await removeRefreshToken();
      }
    }
    return Promise.reject(error);
  },
);

// --- Request Helpers ---
const makeRequest = async (method, endpoint, data = null, config = {}) => {
  try {
    const response = await apiClient[method.toLowerCase()](
      endpoint,
      method.toLowerCase() === "get" ? { params: data, ...config } : data,
      method.toLowerCase() === "get" ? undefined : config,
    );
    return response.data;
  } catch (error) {
    console.error("API Error:", method, endpoint, error);
    throw error;
  }
};

const apiService = {
  auth: {
    login: async (identifier, password) => {
      const response = await makeRequest("post", "auth/login", {
        identifier,
        password,
      });
      const { access, refresh } = response;
      if (access && refresh) {
        await setAuthToken(access);
        await setRefreshToken(refresh);
        lastTokenRefresh = Date.now();
        return { ...response, tokensSaved: true };
      }
      return { ...response, tokensSaved: false };
    },

    getJoinForm: async () => {
      return await makeRequest("get", "auth/join/iteration-two");
    },

    joinAsStudent: async (data) => {
      console.log("🔧 joinAsStudent called with data:", data);

      // React Native FormData has issues, let's try URLSearchParams instead
      // Since the backend expects form data, we'll send as application/x-www-form-urlencoded
      const params = new URLSearchParams();

      // Add all data fields to URLSearchParams
      Object.keys(data).forEach((key) => {
        const value = data[key];

        if (value !== null && value !== undefined && value !== "") {
          console.log(`📝 Adding to URLSearchParams: ${key} = "${value}"`);
          params.append(key, String(value));
        } else {
          console.warn(
            `⚠️ Skipping null/undefined/empty value for key: ${key}`,
          );
        }
      });

      try {
        // Send as URL-encoded form data
        const response = await apiClient.post("auth/join/as-student", params, {
          headers: {
            Accept: "application/json",
            "Content-Type": "application/x-www-form-urlencoded",
          },
        });
        return response.data;
      } catch (error) {
        console.error(
          "❌ Student registration failed:",
          error.response?.data || error.message,
        );
        // Log full error details for debugging
        if (error.response) {
          console.error("Response status:", error.response.status);
          console.error("Response data:", error.response.data);
          console.error("Response headers:", error.response.headers);
        }
        throw error;
      }
    },

    joinAsNonStudent: async (data) => {
      console.log("🔧 joinAsNonStudent called with data:", data);

      // React Native FormData has issues, let's try URLSearchParams instead
      // Since the backend expects form data, we'll send as application/x-www-form-urlencoded
      const params = new URLSearchParams();

      // Add all data fields to URLSearchParams
      Object.keys(data).forEach((key) => {
        const value = data[key];

        if (value !== null && value !== undefined && value !== "") {
          console.log(`📝 Adding to URLSearchParams: ${key} = "${value}"`);
          params.append(key, String(value));
        } else {
          console.warn(
            `⚠️ Skipping null/undefined/empty value for key: ${key}`,
          );
        }
      });

      console.log("🚀 Making URL-encoded request to backend");
      console.log("📝 Final params string:", params.toString());

      try {
        // Send as URL-encoded form data
        const response = await apiClient.post(
          "auth/join/as-non-student",
          params,
          {
            headers: {
              Accept: "application/json",
              "Content-Type": "application/x-www-form-urlencoded",
            },
          },
        );
        console.log("✅ Non-student registration successful:", response.data);
        return response.data;
      } catch (error) {
        console.error(
          "❌ Non-student registration failed:",
          error.response?.data || error.message,
        );
        // Log full error details for debugging
        if (error.response) {
          console.error("Response status:", error.response.status);
          console.error("Response data:", error.response.data);
          console.error("Response headers:", error.response.headers);
        }
        throw error;
      }
    },

    checkPreferencesCompleted: async () => {
      return await makeRequest(
        "get",
        "auth/get-user-preferences-completion-status",
      );
    },
    getCurrentUserPreferences: async () => {
      return await makeRequest("get", "auth/get-user-preferences");
    },
  },

  explore: {
    exploreEvents: async (offset = 0, limit = 10) => {
      return await makeRequest("get", "core/events", { offset, limit });
    },
    searchEvents: async (searchParams = {}) => {
      const { q, category, city, state, ticketing, limit = 20 } = searchParams;

      // Build query parameters
      const params = {};
      if (q && q.trim()) params.q = q.trim();
      if (category) params.category = category;
      if (city) params.city = city;
      if (state) params.state = state;
      if (ticketing) params.ticketing = ticketing;
      if (limit) params.limit = limit;

      return await makeRequest("get", "core/events/search", params);
    },
    getEventDetails: async (eventId) => {
      if (!eventId) {
        throw new Error("Event ID is required");
      }
      return await makeRequest("get", `core/event/${eventId}`);
    },
    getEventPhotos: async (eventId) => {
      if (!eventId) {
        throw new Error("Event ID is required");
      }
      return await makeRequest("get", `core/event/${eventId}/photos`);
    },
    getEventGuestListPreview: async (eventId) => {
      if (!eventId) {
        throw new Error("Event ID is required");
      }
      return await makeRequest("get", `core/event/${eventId}/guests/preview`);
    },
    doesGuestListExist: async (eventId) => {
      if (!eventId) {
        throw new Error("Event ID is required");
      }
      return await makeRequest("get", `core/event/${eventId}/guests/exists`);
    },
    doesBodyPhotosExist: async (eventId) => {
      if (!eventId) {
        throw new Error("Event ID is required");
      }
      return await makeRequest("get", `core/event/${eventId}/photos/exists`);
    },
    getFullGuestList: async (eventId) => {
      if (!eventId) {
        throw new Error("Event ID is required");
      }
      return await makeRequest("get", `core/event/${eventId}/guests`);
    },
    eventIsFavorite: async (eventId) => {
      if (!eventId) {
        throw new Error("Event ID is required");
      }
      return await makeRequest("get", `core/event/${eventId}/isFavorite`);
    },
    toggleFavorite: async (eventId) => {
      if (!eventId) {
        throw new Error("Event ID is required");
      }
      return await makeRequest("post", `core/event/${eventId}/toggleFavorite`);
    },
    rsvp: async (eventId, displayOnGuestlist = false) => {
      if (!eventId) {
        throw new Error("Event ID is required");
      }
      // Create form data for the RSVP request
      const formData = new FormData();
      formData.append("display_on_guestlist", displayOnGuestlist.toString());

      return await makeRequest("post", `core/event/${eventId}/rsvp`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
    },
    processCheckout: async (eventId, data) => {
      if (!eventId) {
        throw new Error("Event ID is required");
      }
      return await makeRequest("post", `ticket/process_checkout`, data);
    },
  },

  account: {
    getUserProfileOverview: async () => {
      return await makeRequest("get", "account/profileOverview");
    },
    getUserProfile: async () => {
      return await makeRequest("get", "account/profile/detailed");
    },
    getUserColleges: async () => {
      return await makeRequest("get", "account/getUserCollege");
    },
    deleteUserProfile: async (reason) => {
      const formData = new FormData();

      // Only append reason if it's provided and not empty
      if (reason && reason.trim()) {
        formData.append("reason", reason.trim());
      }
      // If no reason or empty, the API will default to "other"

      return await makeRequest(
        "post",
        "account/profile/delete-with-reason",
        formData,
      );
    },
    getEditProfileFields: async () => {
      return await makeRequest("get", "account/editProfile");
    },
    editUserProfile: async (data) => {
      // For FormData, we need to let the browser set the content type
      const config = {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      };
      return await makeRequest("post", "account/editProfile", data, config);
    },

    getUserPreferencesForm: async () => {
      return await makeRequest("get", "account/preferences/form");
    },

    getFavouritedEvents: async () => {
      return await makeRequest("get", "account/profile/favoriteEvents");
    },

    getUserTickets: async () => {
      try {
        const response = await makeRequest("get", "account/getUserTickets");
        console.log("🎫 Tickets response structure:", response);
        return response;
      } catch (error) {
        console.error(
          "❌ Failed to fetch user tickets:",
          error.response?.data || error.message,
        );
        throw error;
      }
    },

    getUserTicketDetails: async (ticketId) => {
      if (!ticketId) {
        throw new Error("Ticket ID is required");
      }
      try {
        console.log("🔍 Fetching ticket details for ID:", ticketId);
        const response = await makeRequest(
          "get",
          `account/getUserTickets/${ticketId}/details`,
        );
        console.log("✅ Ticket details response:", response);
        return response;
      } catch (error) {
        console.error(
          "❌ Failed to fetch user ticket details:",
          error.response?.data || error.message,
        );
        throw error;
      }
    },

    getCurrentUserPreferences: async () => {
      return await makeRequest("get", "auth/get-user-preferences");
    },

    setUserPreferences: async (data) => {
      console.log("🔧 setUserPreferences called with data:", data);

      // React Native FormData has issues, let's use URLSearchParams instead
      // Since the backend expects form data, we'll send as application/x-www-form-urlencoded
      const params = new URLSearchParams();

      // Add all preference fields to URLSearchParams
      Object.keys(data).forEach((key) => {
        const value = data[key];

        if (value !== null && value !== undefined) {
          // Handle arrays by converting to JSON string for backend's parse_list function
          if (Array.isArray(value)) {
            // Only add non-empty arrays or always add to match backend expectations
            const jsonValue = JSON.stringify(value);
            console.log(
              `📝 Adding array to URLSearchParams: ${key} = ${jsonValue}`,
            );
            params.append(key, jsonValue);
          } else if (value !== "") {
            // Handle single values (strings, numbers, etc.)
            const stringValue = String(value);
            console.log(
              `📝 Adding to URLSearchParams: ${key} = "${stringValue}"`,
            );
            params.append(key, stringValue);
          }
        } else {
          console.warn(`⚠️ Skipping null/undefined value for key: ${key}`);
        }
      });

      console.log("🚀 Making URL-encoded request to backend");
      console.log("📝 Final params string:", params.toString());

      try {
        // Send as URL-encoded form data
        const response = await apiClient.post("account/preferences", params, {
          headers: {
            Accept: "application/json",
            "Content-Type": "application/x-www-form-urlencoded",
          },
        });
        console.log("✅ Preferences saved successfully:", response.data);
        return response.data;
      } catch (error) {
        console.error(
          "❌ Failed to save preferences:",
          error.response?.data || error.message,
        );
        // Log full error details for debugging
        if (error.response) {
          console.error("Response status:", error.response.status);
          console.error("Response data:", error.response.data);
          console.error("Response headers:", error.response.headers);
        }
        throw error;
      }
    },
    getPrivacySettings: async () => {
      return await makeRequest("get", "account/privacy-settings");
    },
    setPrivacySettings: async (data) => {
      console.log("🔧 setPrivacySettings called with data:", data);

      // React Native FormData has issues, let's use URLSearchParams instead
      // Since the backend expects form data, we'll send as application/x-www-form-urlencoded
      const params = new URLSearchParams();

      // Add all privacy setting fields to URLSearchParams
      Object.keys(data).forEach((key) => {
        const value = data[key];

        if (value !== null && value !== undefined) {
          // Convert boolean values to strings
          const stringValue = String(value);
          console.log(
            `📝 Adding to URLSearchParams: ${key} = "${stringValue}"`,
          );
          params.append(key, stringValue);
        } else {
          console.warn(`⚠️ Skipping null/undefined value for key: ${key}`);
        }
      });

      // Add platform parameter as required by API
      params.append("platform", "mobile");

      console.log("🚀 Making URL-encoded request to backend");
      console.log("📝 Final params string:", params.toString());

      try {
        // Send as URL-encoded form data
        const response = await apiClient.post(
          "account/privacy-settings",
          params,
          {
            headers: {
              Accept: "application/json",
              "Content-Type": "application/x-www-form-urlencoded",
            },
          },
        );
        console.log("✅ Privacy settings saved successfully:", response.data);
        return response.data;
      } catch (error) {
        console.error(
          "❌ Failed to save privacy settings:",
          error.response?.data || error.message,
        );
        // Log full error details for debugging
        if (error.response) {
          console.error("Response status:", error.response.status);
          console.error("Response data:", error.response.data);
          console.error("Response headers:", error.response.headers);
        }
        throw error;
      }
    },
  },

  college: {
    exploreColleges: async () => {
      return await makeRequest("get", "colleges/explore");
    },
    // Get detailed information about a specific college
    getCollegeDetails: async (collegeId) => {
      if (!collegeId) {
        throw new Error("College ID is required");
      }
      return await makeRequest("get", `colleges/college/${collegeId}/details`);
    },

    // Get events for a specific college
    getCollegeEvents: async (collegeId) => {
      if (!collegeId) {
        throw new Error("College ID is required");
      }
      return await makeRequest("get", `colleges/college/${collegeId}/events`);
    },

    // Get members of a specific college with pagination
    getCollegeMembers: async (collegeId, page = 1, limit = 20) => {
      if (!collegeId) {
        throw new Error("College ID is required");
      }
      return await makeRequest("get", `colleges/college/${collegeId}/members`, {
        page,
        limit,
      });
    },

    // Join a college - sends verification email
    joinCollege: async (collegeId, email) => {
      if (!collegeId) {
        throw new Error("College ID is required");
      }
      if (!email) {
        throw new Error("Email is required");
      }

      console.log("🔧 joinCollege called with:", { collegeId, email });

      try {
        const response = await makeRequest(
          "post",
          `colleges/college/${collegeId}/join`,
          {
            email: email,
          },
        );
        console.log("✅ Join college request successful:", response);
        return response;
      } catch (error) {
        console.error(
          "❌ Join college request failed:",
          error.response?.data || error.message,
        );
        throw error;
      }
    },

    // Verify college join with verification code
    verifyCollegeJoin: async (collegeId, verificationCode) => {
      if (!collegeId) {
        throw new Error("College ID is required");
      }
      if (!verificationCode) {
        throw new Error("Verification code is required");
      }

      console.log("🔧 verifyCollegeJoin called with:", {
        collegeId,
        verificationCode,
      });

      try {
        const response = await makeRequest(
          "post",
          `colleges/college/${collegeId}/verify`,
          {
            code: verificationCode,
          },
        );
        console.log("✅ College verification successful:", response);
        return response;
      } catch (error) {
        console.error(
          "❌ College verification failed:",
          error.response?.data || error.message,
        );
        throw error;
      }
    },

    // Leave a college
    leaveCollege: async (collegeId) => {
      if (!collegeId) {
        throw new Error("College ID is required");
      }

      console.log("🔧 leaveCollege called with collegeId:", collegeId);

      try {
        const response = await makeRequest(
          "post",
          `colleges/college/${collegeId}/leave`,
        );
        console.log("✅ Leave college successful:", response);
        return response;
      } catch (error) {
        console.error(
          "❌ Leave college failed:",
          error.response?.data || error.message,
        );
        throw error;
      }
    },
  },

  social: {
    getFriends: async () => {
      return await makeRequest("get", "social/get_user_friends_paginated");
    },
    getUserProfile: async (username) => {
      // URL encode the username to handle special characters like #
      const encodedUsername = encodeURIComponent(username);
      return await makeRequest("get", `social/user/${encodedUsername}`);
    },
    search: async (query) => {
      // URL encode the query to handle special characters
      const encodedQuery = encodeURIComponent(query);
      return await makeRequest("get", `social/search`, {
        query: encodedQuery,
      });
    },
    checkFriendRequestStatus: async (targetUsername) => {
      // URL encode the username to handle special characters like #
      const encodedUsername = encodeURIComponent(targetUsername);
      return await makeRequest(
        "get",
        `social/check-friend-request-status/${encodedUsername}`,
      );
    },
    sendFriendRequest: async (receiverUsername, platform = "mobile") => {
      // URL encode the username to handle special characters like #
      const encodedUsername = encodeURIComponent(receiverUsername);

      console.log("🔧 sendFriendRequest called with:", {
        receiverUsername,
        platform,
      });

      try {
        const response = await makeRequest(
          "post",
          `social/send-friend-request/${encodedUsername}`,
          { platform },
        );
        console.log("✅ Friend request sent successfully:", response);
        return response;
      } catch (error) {
        console.error(
          "❌ Failed to send friend request:",
          error.response?.data || error.message,
        );
        // Log full error details for debugging
        if (error.response) {
          console.error("Response status:", error.response.status);
          console.error("Response data:", error.response.data);
          console.error("Response headers:", error.response.headers);
        }
        throw error;
      }
    },
    cancelFriendRequest: async (receiverUsername) => {
      // URL encode the username to handle special characters like #
      const encodedUsername = encodeURIComponent(receiverUsername);
      return await makeRequest(
        "post",
        `social/cancel-friend-request/${encodedUsername}`,
      );
    },
    acceptFriendRequest: async (senderUsername) => {
      // URL encode the username to handle special characters like #
      const encodedUsername = encodeURIComponent(senderUsername);
      return await makeRequest(
        "post",
        `social/accept-friend-request/${encodedUsername}`,
      );
    },
    declineFriendRequest: async (senderUsername) => {
      // URL encode the username to handle special characters like #
      const encodedUsername = encodeURIComponent(senderUsername);
      return await makeRequest(
        "post",
        `social/decline-friend-request/${encodedUsername}`,
      );
    },
    removeFriend: async (friendUsername) => {
      // URL encode the username to handle special characters like #
      const encodedUsername = encodeURIComponent(friendUsername);
      return await makeRequest(
        "post",
        `social/remove-friend/${encodedUsername}`,
      );
    },
    getUserCrews: async (page = 1, pageSize = 10) => {
      return await makeRequest("get", "social/get_user_crews_paginated", {
        page,
        page_size: pageSize,
      });
    },
    getCrewDetails: async (crewId) => {
      return await makeRequest(
        "get",
        `social/get_crew_details_with_members/${crewId}`,
      );
    },
    getAllUserCrews: async () => {
      return await makeRequest("get", "social/get_all_user_crews");
    },
    getSentFriendRequests: async () => {
      return await makeRequest("get", "social/get-sent-friend-requests");
    },
    getReceivedFriendRequests: async () => {
      return await makeRequest("get", "social/get-received-friend-requests");
    },
    getSentCrewInvites: async () => {
      return await makeRequest("get", "social/get-sent-crew-invites");
    },
    getReceivedCrewInvites: async () => {
      return await makeRequest("get", "social/get-received-crew-invites");
    },
    acceptCrewInvite: async (requestId) => {
      return await makeRequest(
        "post",
        `social/accept-crew-invite/${requestId}`,
      );
    },
    declineCrewInvite: async (requestId) => {
      return await makeRequest(
        "post",
        `social/decline-crew-invite/${requestId}`,
      );
    },
    cancelCrewInvite: async (requestId) => {
      return await makeRequest(
        "post",
        `social/cancel-crew-invite/${requestId}`,
      );
    },

    crew: {
      getCreateCrewFormFields: async () => {
        return await makeRequest("get", "social/create-crew/form-fields");
      },
      createCrew: async ({ name, bio, crew_image }) => {
        const formData = new FormData();
        formData.append("name", name);
        formData.append("bio", bio);
        if (crew_image) {
          formData.append("crew_image", crew_image);
        }
        return await makeRequest("post", "social/crew/create", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      },
      inviteFriendToCrew: async (crewId, friend_user_id) => {
        return await makeRequest(
          "post",
          `social/crew/${crewId}/invite-friend`,
          { friend_user_id },
        );
      },
      getFriendsNotInCrew: async (crewId) => {
        return await makeRequest(
          "get",
          `social/crew/${crewId}/friends-not-in-crew`,
        );
      },
      searchFriendsNotInCrew: async (crewId, query) => {
        return await makeRequest(
          "get",
          `social/crew/${crewId}/search-friends`,
          { query },
        );
      },
      checkCrewInviteStatus: async (crewId, targetUsername) => {
        // URL encode the username to handle special characters like #
        const encodedUsername = encodeURIComponent(targetUsername);
        return await makeRequest(
          "get",
          `social/crew/${crewId}/invite-status/${encodedUsername}`,
        );
      },
      checkCrewJoinRequestStatus: async (crewId) => {
        if (!crewId) {
          throw new Error("Crew ID is required");
        }
        return await makeRequest(
          "get",
          `social/crews/${crewId}/check-join-request`,
        );
      },
      leaveCrew: async (crewId) => {
        return await makeRequest("post", `social/crew/${crewId}/leave`);
      },
      kickMemberFromCrew: async (crewId, member_user_id) => {
        return await makeRequest("post", `social/crew/${crewId}/kick-member`, {
          member_user_id,
        });
      },
      deleteCrew: async (crewId) => {
        return await makeRequest("delete", `social/crew/${crewId}/delete`);
      },
      getCrewInfo: async (crewId) => {
        return await makeRequest("get", `social/crew/${crewId}/info`);
      },
      // --- Edit Crew Form Fields ---
      getEditCrewImageFormFields: async () => {
        return await makeRequest("get", "social/edit-crew-image/form-fields");
      },
      getEditCrewNameFormFields: async () => {
        return await makeRequest("get", "social/edit-crew-name/form-fields");
      },
      getEditCrewBioFormFields: async () => {
        return await makeRequest("get", "social/edit-crew-bio/form-fields");
      },

      // --- Edit Crew Actions ---
      editCrewImage: async (crewId, crew_image) => {
        if (!crewId || !crew_image) {
          throw new Error("Crew ID and image are required");
        }
        const formData = new FormData();
        formData.append("crew_image", crew_image);
        return await makeRequest(
          "post",
          `social/crew/${crewId}/edit-image`,
          formData,
          {
            headers: { "Content-Type": "multipart/form-data" },
          },
        );
      },
      editCrewName: async (crewId, name) => {
        if (!crewId || !name) {
          throw new Error("Crew ID and name are required");
        }
        const params = new URLSearchParams();
        params.append("name", name);
        return await makeRequest(
          "post",
          `social/crew/${crewId}/edit-name`,
          params,
          {
            headers: {
              Accept: "application/json",
              "Content-Type": "application/x-www-form-urlencoded",
            },
          },
        );
      },
      editCrewBio: async (crewId, bio) => {
        if (!crewId || !bio) {
          throw new Error("Crew ID and bio are required");
        }
        const params = new URLSearchParams();
        params.append("bio", bio);
        return await makeRequest(
          "post",
          `social/crew/${crewId}/edit-bio`,
          params,
          {
            headers: {
              Accept: "application/json",
              "Content-Type": "application/x-www-form-urlencoded",
            },
          },
        );
      },

      // --- Crew Messaging/Chat ---
      sendCrewMessage: async (crewId, { content, eventId }) => {
        if (!crewId) {
          throw new Error("Crew ID is required");
        }
        if (!content && !eventId) {
          throw new Error("Either content or eventId must be provided");
        }
        const params = new URLSearchParams();
        if (content) {
          params.append("content", content);
        }
        if (eventId) {
          params.append("event_id", eventId);
        }
        return await makeRequest(
          "post",
          `social/crew/${crewId}/message`,
          params,
          {
            headers: {
              Accept: "application/json",
              "Content-Type": "application/x-www-form-urlencoded",
            },
          },
        );
      },

      shareEventToCrew: async (crewId, eventId) => {
        if (!crewId || !eventId) {
          throw new Error("Crew ID and event ID are required");
        }
        // Use the new crew message endpoint to share events
        const params = new URLSearchParams();
        params.append("event_id", eventId);
        return await makeRequest(
          "post",
          `social/crew/${crewId}/message`,
          params,
          {
            headers: {
              Accept: "application/json",
              "Content-Type": "application/x-www-form-urlencoded",
            },
          },
        );
      },

      shareEventToCrewWithMessage: async (crewId, eventId, message) => {
        if (!crewId || !eventId) {
          throw new Error("Crew ID and event ID are required");
        }
        // Share event with optional message
        const params = new URLSearchParams();
        params.append("event_id", eventId);
        if (message) {
          params.append("content", message);
        }
        return await makeRequest(
          "post",
          `social/crew/${crewId}/message`,
          params,
          {
            headers: {
              Accept: "application/json",
              "Content-Type": "application/x-www-form-urlencoded",
            },
          },
        );
      },

      getCrewMessages: async (crewId, page = 1, pageSize = 20) => {
        if (!crewId) {
          throw new Error("Crew ID is required");
        }
        return await makeRequest("get", `social/crew/${crewId}/messages`, {
          page,
          page_size: pageSize,
        });
      },

      getCrewSharedEvents: async (crewId, page = 1, pageSize = 20) => {
        if (!crewId) {
          throw new Error("Crew ID is required");
        }
        return await makeRequest("get", `social/crew/${crewId}/shared-events`, {
          page,
          page_size: pageSize,
        });
      },
      requestJoinCrew: async (crewId, platform) => {
        const params = {};
        if (platform) params.platform = platform;
        return await makeRequest(
          "post",
          `social/crews/${crewId}/request-join`,
          params,
        );
      },
      listPendingJoinRequests: async (crewId) => {
        return await makeRequest("get", `social/crews/${crewId}/join-requests`);
      },
      acceptJoinRequest: async (crewId, requestId, platform) => {
        const params = {};
        if (platform) params.platform = platform;
        return await makeRequest(
          "post",
          `social/crews/${crewId}/join-requests/${requestId}/accept`,
          params,
        );
      },
      declineJoinRequest: async (crewId, requestId, platform) => {
        const params = {};
        if (platform) params.platform = platform;
        return await makeRequest(
          "post",
          `social/crews/${crewId}/join-requests/${requestId}/decline`,
          params,
        );
      },
    },

    recommendations: {
      getFriendsSuggestions: async () => {
        return await makeRequest("get", "walle/suggest/friends/personalized");
      },
      getEventsSuggestions: async () => {
        return await makeRequest("get", "walle/suggest/events");
      },
      getCrewSuggestions: async (limit = 10, platform) => {
        const params = { limit };
        if (platform) params.platform = platform;
        return await makeRequest("get", "walle/suggest/crews", params);
      },
    },

    messages: {
      getFixedMessages: async () => {
        return await makeRequest("get", "social/fixed-messages");
      },

      sendMessage: async (data) => {
        console.log("🔧 sendMessage called with data:", data);
        // Validate required fields
        if (!data.receiver_username) {
          throw new Error("Receiver username is required");
        }
        if (!data.fixed_message_id && !data.content) {
          throw new Error("Either fixed_message_id or content is required");
        }
        const payload = {
          receiver_username: data.receiver_username,
        };
        if (data.fixed_message_id)
          payload.fixed_message_id = data.fixed_message_id;
        if (data.content) payload.content = data.content;
        if (data.event_id) payload.event_id = data.event_id;
        try {
          const response = await makeRequest(
            "post",
            "social/messages/send",
            payload,
          );
          console.log("✅ Message sent successfully:", response);
          return response;
        } catch (error) {
          console.error(
            "❌ Failed to send message:",
            error.response?.data || error.message,
          );
          throw error;
        }
      },

      getInbox: async () => {
        return await makeRequest("get", "social/messages/inbox");
      },

      getConversation: async (username) => {
        if (!username) {
          throw new Error("Username is required");
        }

        // URL encode the username to handle special characters like #
        const encodedUsername = encodeURIComponent(username);

        console.log("🔧 getConversation called with username:", username);
        console.log("🔧 Encoded username:", encodedUsername);

        try {
          const response = await makeRequest(
            "get",
            `social/messages/chat/${encodedUsername}`,
          );
          console.log("✅ Conversation retrieved successfully:", response);
          return response;
        } catch (error) {
          console.error(
            "❌ Failed to get conversation:",
            error.response?.data || error.message,
          );
          throw error;
        }
      },

      markMessageAsSeen: async (messageId) => {
        if (!messageId) {
          throw new Error("Message ID is required");
        }

        console.log("🔧 markMessageAsSeen called with messageId:", messageId);

        try {
          const response = await makeRequest(
            "post",
            `social/messages/mark-seen/${messageId}`,
          );
          console.log("✅ Message marked as seen:", response);
          return response;
        } catch (error) {
          console.error(
            "❌ Failed to mark message as seen:",
            error.response?.data || error.message,
          );
          throw error;
        }
      },

      reactToMessage: async (data) => {
        console.log("🔧 reactToMessage called with data:", data);

        // Validate required fields
        if (!data.message_id) {
          throw new Error("Message ID is required");
        }
        if (!data.emoji) {
          throw new Error("Emoji is required");
        }

        try {
          const response = await makeRequest("post", "social/messages/react", {
            message_id: data.message_id,
            emoji: data.emoji,
          });
          console.log("✅ Message reaction recorded successfully:", response);
          return response;
        } catch (error) {
          console.error(
            "❌ Failed to react to message:",
            error.response?.data || error.message,
          );
          throw error;
        }
      },

      getMessageContacts: async () => {
        return await makeRequest("get", "social/messages/contacts");
      },
      getFriendMessages: async (username) => {
        const encodedUsername = encodeURIComponent(username);
        return await makeRequest(
          "get",
          `social/messages/contacts/${encodedUsername}/conversation`,
        );
      },
      sendFriendMessage: async ({ username, content }) => {
        if (!username || !content)
          throw new Error("Username and content required");
        const encodedUsername = encodeURIComponent(username);
        return await makeRequest(
          "post",
          `social/messages/contacts/${encodedUsername}/send`,
          { content },
        );
      },
    },

    tracing: {
      sendTraceBatch: async (traces) => {
        if (!traces || !Array.isArray(traces) || traces.length === 0) {
          throw new Error("Traces array is required and must not be empty");
        }

        console.log("🔧 sendTraceBatch called with traces:", traces);

        try {
          const response = await makeRequest("post", "tracing/trace/batch", {
            traces: traces,
          });
          console.log("✅ Trace batch sent successfully:", response);
          return response;
        } catch (error) {
          console.error(
            "❌ Failed to send trace batch:",
            error.response?.data || error.message,
          );
          throw error;
        }
      },
    },

    surf: {
      getSurfPostFields: async () => {
        return await makeRequest("get", "social/surf-post-form-fields");
      },

      deleteSurfPost: async (postId) => {
        if (!postId) {
          throw new Error("Post ID is required");
        }

        console.log("🔧 deleteSurfPost called with postId:", postId);

        try {
          const response = await makeRequest(
            "delete",
            `social/surf-posts/${postId}`,
          );
          console.log("✅ Surf post deleted successfully:", response);
          return response;
        } catch (error) {
          console.error(
            "❌ Failed to delete surf post:",
            error.response?.data || error.message,
          );
          throw error;
        }
      },

      createSurfPost: async (data) => {
        console.log("🔧 createSurfPost called with data:", data);

        // Validate required fields
        if (!data.event_id) {
          throw new Error("Event ID is required");
        }
        if (!data.content) {
          throw new Error("Content is required");
        }

        try {
          const response = await makeRequest(
            "post",
            "social/create-surf-post",
            {
              event_id: data.event_id,
              content: data.content,
            },
          );
          console.log("✅ Surf post created successfully:", response);
          return response;
        } catch (error) {
          console.error(
            "❌ Failed to create surf post:",
            error.response?.data || error.message,
          );
          throw error;
        }
      },

      getSurfPosts: async (page = 1, pageSize = 10) => {
        return await makeRequest("get", "social/surf-posts", {
          page,
          page_size: pageSize,
        });
      },

      searchSurfPosts: async (
        query,
        page = 1,
        pageSize = 20,
        sortBy = "created_at",
        order = "desc",
      ) => {
        if (!query || !query.trim()) {
          throw new Error("Search query is required");
        }

        console.log("🔍 searchSurfPosts called with:", {
          query,
          page,
          pageSize,
          sortBy,
          order,
        });

        try {
          const response = await makeRequest(
            "get",
            "social/surf-posts/search",
            {
              query: query.trim(),
              page,
              page_size: pageSize,
              sort_by: sortBy,
              order: order,
            },
          );
          console.log("✅ Search completed successfully:", response);
          return response;
        } catch (error) {
          console.error(
            "❌ Failed to search surf posts:",
            error.response?.data || error.message,
          );
          throw error;
        }
      },

      getMySurfPosts: async (page = 1, pageSize = 10) => {
        return await makeRequest("get", "social/surf-posts/my-posts", {
          page,
          page_size: pageSize,
        });
      },

      getSurfPostDetails: async (postId) => {
        if (!postId) {
          throw new Error("Post ID is required");
        }
        return await makeRequest("get", `surf/post/${postId}`);
      },

      voteOnPost: async (postId, voteValue) => {
        if (!postId) {
          throw new Error("Post ID is required");
        }
        if (!voteValue || ![1, -1].includes(voteValue)) {
          throw new Error("Vote value must be 1 (tideup) or -1 (tidedown)");
        }

        console.log("🔧 voteOnPost called with:", {
          postId,
          voteValue,
        });

        try {
          const response = await makeRequest("post", "social/surf-posts/vote", {
            post_id: postId,
            vote: voteValue,
          });
          console.log("✅ Vote recorded successfully:", response);
          return response;
        } catch (error) {
          console.error(
            "❌ Failed to vote on post:",
            error.response?.data || error.message,
          );
          throw error;
        }
      },

      downvotePost: async (postId) => {
        if (!postId) {
          throw new Error("Post ID is required");
        }

        console.log("🔧 downvotePost called with postId:", postId);

        try {
          const response = await makeRequest(
            "post",
            `social/surf-posts/downvote/${postId}`,
          );
          console.log("✅ Downvote recorded successfully:", response);
          return response;
        } catch (error) {
          console.error(
            "❌ Failed to downvote post:",
            error.response?.data || error.message,
          );
          throw error;
        }
      },

      checkUserVote: async (postId) => {
        if (!postId) {
          throw new Error("Post ID is required");
        }

        console.log("🔧 checkUserVote called with postId:", postId);

        try {
          const response = await makeRequest(
            "get",
            `social/surf-posts/vote/${postId}`,
          );
          console.log("✅ User vote status retrieved:", response);
          return response;
        } catch (error) {
          console.error(
            "❌ Failed to check user vote:",
            error.response?.data || error.message,
          );
          throw error;
        }
      },

      getSurfPostDetails: async (postId) => {
        if (!postId) {
          throw new Error("Post ID is required");
        }
        return await makeRequest("get", `social/surf-posts/post/${postId}`);
      },

      getSurfPostForEvent: async (eventId, limit = 20) => {
        if (!eventId) {
          throw new Error("Event ID is required");
        }
        return await makeRequest("get", `social/surf-posts/${eventId}`, {
          limit,
        });
      },

      getTopSurfPosts: async (eventId) => {
        if (!eventId) {
          throw new Error("Event ID is required");
        }

        console.log("🔧 getTopSurfPosts called with eventId:", eventId);

        try {
          const response = await makeRequest(
            "get",
            `social/surf-posts/top/${eventId}`,
          );
          console.log("✅ Top surf posts retrieved successfully:", response);
          return response;
        } catch (error) {
          console.error(
            "❌ Failed to get top surf posts:",
            error.response?.data || error.message,
          );
          throw error;
        }
      },
    },
  },

  notifications: {
    registerPushToken: async (token) => {
      if (!token) {
        throw new Error("Token is required");
      }
      try {
        const formData = new FormData();
        formData.append("token", token);
        formData.append("platform", Platform.OS);

        const response = await makeRequest(
          "post",
          "notifications/push/token",
          formData,
          {
            headers: {
              "Content-Type": "multipart/form-data",
            },
          },
        );
        console.log("✅ Push token registered successfully:", response);
        return response;
      } catch (error) {
        console.error(
          "❌ Failed to register push token:",
          error.response?.data || error.message,
        );
        throw error;
      }
    },

    registerPushTokenForCurrentUser: async (token) => {
      return await apiService.notifications.registerPushToken(token);
    },
  },

  isAuthenticated: async () => !!(await getAuthToken()),
};

export default apiService;

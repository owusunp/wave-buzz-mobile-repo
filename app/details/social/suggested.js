import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
  Image,
  FlatList,
  Alert,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getFont } from "../../components/FontProvider";
import apiService from "../../../utilities/apiService";
import ProfilePopup from "../../popups/profile/profile";
import FriendCard from "../../components/social/reusable/friendCard";
import AsyncStorage from "@react-native-async-storage/async-storage";
import CrewCard from "../../components/social/surf/crewCard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAlert } from "../../components/alerts";
import metrics from "../../utilities/metrics";

const SuggestedList = ({ onCrewPress, navigation }) => {
  const [activeTab, setActiveTab] = useState("friends");
  const insets = useSafeAreaInsets();

  // Profile data for OTEL tracing
  const [profileData, setProfileData] = useState(null);

  // OTEL Tracing utility function
  const sendTrace = async (
    traceType,
    name,
    fromPage,
    toPage,
    attributes = {},
    userProfile = null,
  ) => {
    try {
      const trace = {
        type: traceType,
        name,
        timestamp: new Date().toISOString(),
        from_page: fromPage,
        to_page: toPage,
        latency_ms: Date.now() % 1000,
        user_id: userProfile?.username || null,
        attributes: {
          platform: Platform.OS,
          screen: "SuggestedList",
          active_tab: activeTab,
          ...attributes,
        },
      };
      await apiService.social.tracing.sendTraceBatch([trace]);
    } catch (error) {
      console.warn("Failed to send trace:", error);
    }
  };
  // Friend suggestions state
  const [friendSuggestions, setFriendSuggestions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [backgroundRefreshing, setBackgroundRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [profilePopupVisible, setProfilePopupVisible] = useState(false);
  const [selectedUsername, setSelectedUsername] = useState("");

  // Crew suggestions state
  const [crewSuggestions, setCrewSuggestions] = useState(null);
  const [crewLoading, setCrewLoading] = useState(true);
  const [crewRefreshing, setCrewRefreshing] = useState(false);
  const [crewBackgroundRefreshing, setCrewBackgroundRefreshing] =
    useState(false);
  const [crewError, setCrewError] = useState(null);

  // Add state for join requests
  const [joinRequestStatus, setJoinRequestStatus] = useState({}); // { [crew_id]: 'pending' | 'accepted' | undefined }
  const [joinRequestLoading, setJoinRequestLoading] = useState({}); // { [crew_id]: boolean }

  // Cache keys
  const CACHE_KEY = "friend_suggestions_cache";
  const CACHE_TIMESTAMP_KEY = "friend_suggestions_timestamp";
  const CREW_CACHE_KEY = "crew_suggestions_cache";
  const CREW_CACHE_TIMESTAMP_KEY = "crew_suggestions_timestamp";
  const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  // Cache helper functions
  const saveToCache = async (data) => {
    try {
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(data));
      await AsyncStorage.setItem(CACHE_TIMESTAMP_KEY, Date.now().toString());
    } catch (error) {
      console.error("Failed to save to cache:", error);
    }
  };

  const loadFromCache = async () => {
    try {
      const cachedData = await AsyncStorage.getItem(CACHE_KEY);
      const timestamp = await AsyncStorage.getItem(CACHE_TIMESTAMP_KEY);

      if (cachedData && timestamp) {
        const age = Date.now() - parseInt(timestamp);
        if (age < CACHE_DURATION) {
          return JSON.parse(cachedData);
        }
      }
      return null;
    } catch (error) {
      console.error("Failed to load from cache:", error);
      return null;
    }
  };

  const clearCache = async () => {
    try {
      await AsyncStorage.removeItem(CACHE_KEY);
      await AsyncStorage.removeItem(CACHE_TIMESTAMP_KEY);
    } catch (error) {
      console.error("Failed to clear cache:", error);
    }
  };

  // Crew cache helpers
  const saveCrewToCache = async (data) => {
    try {
      await AsyncStorage.setItem(CREW_CACHE_KEY, JSON.stringify(data));
      await AsyncStorage.setItem(
        CREW_CACHE_TIMESTAMP_KEY,
        Date.now().toString(),
      );
    } catch (error) {
      console.error("Failed to save crew to cache:", error);
    }
  };
  const loadCrewFromCache = async () => {
    try {
      const cachedData = await AsyncStorage.getItem(CREW_CACHE_KEY);
      const timestamp = await AsyncStorage.getItem(CREW_CACHE_TIMESTAMP_KEY);
      if (cachedData && timestamp) {
        const age = Date.now() - parseInt(timestamp);
        if (age < CACHE_DURATION) {
          return JSON.parse(cachedData);
        }
      }
      return null;
    } catch (error) {
      console.error("Failed to load crew from cache:", error);
      return null;
    }
  };
  const clearCrewCache = async () => {
    try {
      await AsyncStorage.removeItem(CREW_CACHE_KEY);
      await AsyncStorage.removeItem(CREW_CACHE_TIMESTAMP_KEY);
    } catch (error) {
      console.error("Failed to clear crew cache:", error);
    }
  };

  // Check join request status for a crew
  const checkJoinRequestStatus = async (crewId) => {
    try {
      const response =
        await apiService.social.crew.checkCrewJoinRequestStatus(crewId);
      // Map the response status to our local state
      let status = response.status;
      if (response.has_request && response.status === "pending") {
        status = "pending";
      } else if (response.status === "member") {
        status = "member";
      } else {
        status = "none";
      }

      setJoinRequestStatus((prev) => ({
        ...prev,
        [crewId]: status,
      }));
      return response;
    } catch (error) {
      console.error(
        `Failed to check join request status for crew ${crewId}:`,
        error,
      );
      return null;
    }
  };

  // Check join request status for all crews
  const checkAllJoinRequestStatuses = async (crews) => {
    if (!crews || crews.length === 0) return;

    const promises = crews.map((crew) => checkJoinRequestStatus(crew.crew_id));
    await Promise.allSettled(promises);
  };

  const fetchFriendSuggestions = async () => {
    try {
      const response =
        await apiService.social.recommendations.getFriendsSuggestions();
      setFriendSuggestions(response);
      // Save to cache on successful fetch
      await saveToCache(response);
    } catch (err) {
      console.error("Failed to fetch friend suggestions:", err);
      setError("Failed to load friend suggestions.");
    }
  };

  const fetchSuggestions = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      // Try to load from cache first (only for initial load, not refresh)
      if (!isRefresh) {
        const cachedData = await loadFromCache();
        if (cachedData) {
          setFriendSuggestions(cachedData);
          setLoading(false);

          // Refresh in background if cache is stale
          const timestamp = await AsyncStorage.getItem(CACHE_TIMESTAMP_KEY);
          if (timestamp) {
            const age = Date.now() - parseInt(timestamp);
            if (age >= CACHE_DURATION) {
              refreshInBackground();
            }
          }
          return;
        }
      }

      // Fetch fresh data
      await fetchFriendSuggestions();
    } catch (err) {
      console.error("Failed to fetch suggestions:", err);
      setError("Failed to load suggestions.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const refreshInBackground = async () => {
    try {
      setBackgroundRefreshing(true);
      await fetchFriendSuggestions();
    } catch (err) {
      console.error("Background refresh failed:", err);
    } finally {
      setBackgroundRefreshing(false);
    }
  };

  // Fetch crew suggestions
  const fetchCrewSuggestions = async () => {
    try {
      const response =
        await apiService.social.recommendations.getCrewSuggestions();
      setCrewSuggestions(response);
      await saveCrewToCache(response);
      await checkAllJoinRequestStatuses(response.suggested_crews);
    } catch (err) {
      console.error("Failed to fetch crew suggestions:", err);
      setCrewError("Failed to load crew suggestions.");
    }
  };

  const fetchCrew = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setCrewRefreshing(true);
      } else {
        setCrewLoading(true);
      }
      setCrewError(null);
      if (!isRefresh) {
        const cachedData = await loadCrewFromCache();
        if (cachedData) {
          setCrewSuggestions(cachedData);
          setCrewLoading(false);
          // Check join request statuses for cached crews
          await checkAllJoinRequestStatuses(cachedData.suggested_crews);
          const timestamp = await AsyncStorage.getItem(
            CREW_CACHE_TIMESTAMP_KEY,
          );
          if (timestamp) {
            const age = Date.now() - parseInt(timestamp);
            if (age >= CACHE_DURATION) {
              refreshCrewInBackground();
            }
          }
          return;
        }
      }
      await fetchCrewSuggestions();
    } catch (err) {
      console.error("Failed to fetch crew:", err);
      setCrewError("Failed to load crew suggestions.");
    } finally {
      setCrewLoading(false);
      setCrewRefreshing(false);
    }
  };

  const refreshCrewInBackground = async () => {
    try {
      setCrewBackgroundRefreshing(true);
      await fetchCrewSuggestions();
    } catch (err) {
      console.error("Background crew refresh failed:", err);
    } finally {
      setCrewBackgroundRefreshing(false);
    }
  };

  useEffect(() => {
    const fetchUserProfile = async () => {
      try {
        const data = await apiService.account.getUserProfileOverview();
        setProfileData(data);
      } catch (error) {
        console.warn("Failed to fetch user profile for tracing:", error);
      }
    };
    fetchUserProfile();

    // Send component mount trace
    sendTrace(
      "navigation",
      "SuggestedList Component Mount",
      "SocialScreen",
      "SuggestedList",
      {
        initial_tab: activeTab,
      },
      profileData,
    );

    if (activeTab === "friends") {
      fetchSuggestions();
    } else {
      fetchCrew();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleRefresh = () => {
    fetchSuggestions(true);
  };

  const { showSuccess, showError, showInfo } = useAlert();

  const handleSendFriendRequest = async (username) => {
    try {
      // Send interaction trace
      sendTrace(
        "interaction",
        "Send Friend Request",
        "SuggestedList",
        "SuggestedList",
        {
          interaction_type: "friend_request_send",
          target_username: username,
          suggestions_count: friendSuggestions?.recommended_users?.length || 0,
        },
        profileData,
      );

      await apiService.social.sendFriendRequest(username);
      showSuccess("Success", "Friend request sent!");

      // Send success trace
      sendTrace(
        "interaction",
        "Friend Request Success",
        "SuggestedList",
        "SuggestedList",
        {
          interaction_type: "friend_request_success",
          target_username: username,
        },
        profileData,
      );

      // Remove the user from suggestions immediately for better UX
      setFriendSuggestions((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          recommended_users: prev.recommended_users.filter(
            (user) => user.username !== username,
          ),
        };
      });

      // Clear cache and refresh in background
      await clearCache();
      refreshInBackground();
    } catch (error) {
      console.error("Failed to send friend request:", error);
      showError("Error", "Failed to send friend request. Please try again.");
    }
  };

  const handleUserPress = (username) => {
    setSelectedUsername(username);
    setProfilePopupVisible(true);
  };

  const handleCloseProfile = () => {
    setProfilePopupVisible(false);
    setSelectedUsername("");
  };

  const handleRequestJoinCrew = async (crewId) => {
    setJoinRequestLoading((prev) => ({ ...prev, [crewId]: true }));

    // Send interaction trace
    sendTrace(
      "interaction",
      "Request Join Crew",
      "SuggestedList",
      "CrewDetails",
      {
        interaction_type: "crew_join_request",
        crew_id: crewId,
        suggestions_count: crewSuggestions?.crews?.length || 0,
      },
      profileData,
    );

    try {
      const res = await apiService.social.crew.requestJoinCrew(crewId);
      if (res.status === "pending") {
        setJoinRequestStatus((prev) => ({
          ...prev,
          [crewId]: "pending",
        }));
        showSuccess("Request Sent", "Your join request is pending approval.");
      } else if (res.status === "accepted") {
        setJoinRequestStatus((prev) => ({
          ...prev,
          [crewId]: "accepted",
        }));
        showSuccess("Joined", "You are now a member of this crew.");
      } else {
        showInfo("Info", res.detail || "Request processed.");
      }
    } catch (err) {
      // Check if user is already a member
      if (err?.response?.data?.detail?.includes("already a member")) {
        setJoinRequestStatus((prev) => ({
          ...prev,
          [crewId]: "member",
        }));
        showInfo("Already a Member", "You are already a member of this crew.");
      } else {
        showError(
          "Error",
          err?.response?.data?.detail ||
            err.message ||
            "Failed to send join request.",
        );
      }
    } finally {
      setJoinRequestLoading((prev) => ({ ...prev, [crewId]: false }));
    }
  };

  const renderFriendSuggestions = () => {
    if (!friendSuggestions) return null;

    return (
      <View style={styles.container}>
        {/* Background refresh indicator */}
        {backgroundRefreshing && (
          <View style={styles.backgroundRefreshIndicator}>
            <ActivityIndicator size="small" color="#FFFFFF" />
            <Text style={styles.backgroundRefreshText}>
              Updating suggestions...
            </Text>
          </View>
        )}

        <FlatList
          data={friendSuggestions.recommended_users || []}
          keyExtractor={(user) => user.user_id}
          contentContainerStyle={{ paddingBottom: 80 }}
          renderItem={({ item: user }) => (
            <FriendCard
              user={user}
              onPress={handleUserPress}
              showAddButton={true}
              onAddPress={handleSendFriendRequest}
              showScore={true}
            />
          )}
          showsVerticalScrollIndicator={false}
          style={styles.friendsList}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="#FFFFFF"
              colors={["#FFFFFF"]}
            />
          }
        />
      </View>
    );
  };

  const EmptyState = () => (
    <View style={styles.emptyState}>
      <Ionicons name="people-outline" size={80} color="#FFFFFF30" />
      <Text style={styles.emptyTitle}>No Suggestions Yet</Text>
      <Text style={styles.emptyText}>
        We're working on finding the perfect suggestions for you. Check back
        soon!
      </Text>
    </View>
  );

  // Crew tab UI
  const renderCrewSuggestions = () => {
    if (!crewSuggestions) return null;
    return (
      <View style={styles.container}>
        {crewBackgroundRefreshing && (
          <View style={styles.backgroundRefreshIndicator}>
            <ActivityIndicator size="small" color="#FFFFFF" />
            <Text style={styles.backgroundRefreshText}>
              Updating suggestions...
            </Text>
          </View>
        )}
        <FlatList
          data={crewSuggestions.suggested_crews || []}
          keyExtractor={(crew) => crew.crew_id}
          renderItem={({ item: crew }) => (
            <CrewCard
              crew={crew}
              onPress={onCrewPress}
              showRequestButton={true}
              onRequest={() => handleRequestJoinCrew(crew.crew_id)}
              requestStatus={joinRequestStatus[crew.crew_id]}
              requestLoading={joinRequestLoading[crew.crew_id]}
            />
          )}
          showsVerticalScrollIndicator={false}
          style={styles.friendsList}
          refreshControl={
            <RefreshControl
              refreshing={crewRefreshing}
              onRefresh={() => fetchCrew(true)}
              tintColor="#FFFFFF"
              colors={["#FFFFFF"]}
            />
          }
        />
      </View>
    );
  };

  const CrewEmptyState = () => (
    <View style={styles.emptyState}>
      <Ionicons name="people-outline" size={80} color="#FFFFFF30" />
      <Text style={styles.emptyTitle}>No Crew Suggestions Yet</Text>
      <Text style={styles.emptyText}>
        We're working on finding the perfect crews for you. Check back soon!
      </Text>
    </View>
  );

  // Tab bar UI
  const renderTabBar = () => (
    <View style={styles.tabBar}>
      <TouchableOpacity
        style={[styles.tabButton, activeTab === "friends" && styles.activeTab]}
        onPress={() => {
          sendTrace(
            "interaction",
            "Suggestions Tab Switch",
            "SuggestedList",
            "SuggestedList",
            {
              interaction_type: "tab_switch",
              from_tab: activeTab,
              to_tab: "friends",
            },
            profileData,
          );
          setActiveTab("friends");
        }}
      >
        <Text
          style={[
            styles.tabText,
            activeTab === "friends" && styles.activeTabText,
          ]}
        >
          Friends
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.tabButton, activeTab === "crews" && styles.activeTab]}
        onPress={() => {
          sendTrace(
            "interaction",
            "Suggestions Tab Switch",
            "SuggestedList",
            "SuggestedList",
            {
              interaction_type: "tab_switch",
              from_tab: activeTab,
              to_tab: "crews",
            },
            profileData,
          );
          setActiveTab("crews");
        }}
      >
        <Text
          style={[
            styles.tabText,
            activeTab === "crews" && styles.activeTabText,
          ]}
        >
          Crews
        </Text>
      </TouchableOpacity>
    </View>
  );

  // Main render
  let content;
  if (activeTab === "friends") {
    if (loading) {
      content = (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FFFFFF" />
          <Text style={styles.loadingText}>Loading suggestions...</Text>
        </View>
      );
    } else if (error && !friendSuggestions) {
      content = (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={60} color="#FF3B30" />
          <Text style={styles.errorTitle}>Failed to Load</Text>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={handleRefresh}>
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    } else if (!friendSuggestions) {
      content = <EmptyState />;
    } else {
      content = renderFriendSuggestions();
    }
  } else {
    if (crewLoading) {
      content = (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FFFFFF" />
          <Text style={styles.loadingText}>Loading crew suggestions...</Text>
        </View>
      );
    } else if (crewError && !crewSuggestions) {
      content = (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={60} color="#FF3B30" />
          <Text style={styles.errorTitle}>Failed to Load</Text>
          <Text style={styles.errorText}>{crewError}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => fetchCrew(true)}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    } else if (!crewSuggestions) {
      content = <CrewEmptyState />;
    } else {
      content = renderCrewSuggestions();
    }
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {renderTabBar()}
      {content}
      {/* Profile Popup (only for friends tab) */}
      {activeTab === "friends" && (
        <ProfilePopup
          visible={profilePopupVisible}
          onClose={handleCloseProfile}
          username={selectedUsername}
          navigation={navigation}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  friendsList: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "android" ? 30 : 16,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    color: "#FFFFFF",
    fontFamily: getFont("regular"),
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 32,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
  },
  errorText: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.7)",
    textAlign: "center",
    lineHeight: 22,
    fontFamily: getFont("regular"),
  },
  retryButton: {
    backgroundColor: "#007AFF",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
    fontFamily: getFont("semibold"),
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
    paddingTop: 60,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginTop: 16,
    marginBottom: 8,
    fontFamily: getFont("bold"),
  },
  emptyText: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.7)",
    textAlign: "center",
    lineHeight: 22,
    fontFamily: getFont("regular"),
  },
  backgroundRefreshIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 20,
  },
  backgroundRefreshText: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.8)",
    marginLeft: 8,
    fontFamily: getFont("regular"),
  },
  tabBar: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 25,
    marginHorizontal: 16,
    marginTop: Platform.OS === "android" ? metrics.getDynamicSpacing(80) : 0, // Add top margin for Android
    marginBottom: 12,
    overflow: "hidden",
  },
  tabButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 25,
    alignItems: "center",
    backgroundColor: "transparent",
  },
  activeTab: {
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  tabText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: getFont("semibold"),
    opacity: 0.7,
  },
  activeTabText: {
    opacity: 1,
    fontWeight: "bold",
  },
});

export default SuggestedList;

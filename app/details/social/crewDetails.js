import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
  KeyboardAvoidingView,
  TextInput,
  Keyboard,
  Platform,
  ImageBackground,
  FlatList,
  AppState,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getFont } from "../../components/FontProvider";
import apiService from "../../../utilities/apiService";
import TransparentSafeAreaView from "../../components/screen/TransparentSafeAreaView";
import CrewEditingPopup from "../../popups/social/crews/crewEditing";
import { useAlert } from "../../components/alerts";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { width } = Dimensions.get("window");

// Tracing utility functions
const sendTrace = async (
  type,
  name,
  fromPage,
  toPage,
  attributes = {},
  userProfile = null,
) => {
  try {
    const trace = {
      type,
      name,
      timestamp: new Date().toISOString(),
      from_page: fromPage,
      to_page: toPage,
      latency_ms: Date.now() % 1000, // Simple latency approximation
      user_id: userProfile?.username || null, // Include user's username from parameter
      attributes: {
        platform: Platform.OS,
        screen: "CrewDetails",
        ...attributes,
      },
    };

    await apiService.social.tracing.sendTraceBatch([trace]);
  } catch (error) {
    console.warn("Failed to send trace:", error);
    // Don't throw error to avoid breaking app functionality
  }
};

const CrewDetailsScreen = ({ navigation, route }) => {
  const crewId = route?.params?.crewId;
  const initialTab = route?.params?.initialTab || "conversation";
  const [crewData, setCrewData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Custom alert hook
  const { showConfirmation, showError } = useAlert();

  // Tab state
  const [activeTab, setActiveTab] = useState(initialTab);

  // Members tab state
  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [inviteError, setInviteError] = useState(null);
  const [inviteStatus, setInviteStatus] = useState({});
  const [inviteStatusDetails, setInviteStatusDetails] = useState({}); // Track detailed invite info including request_id
  const [friendsNotInCrew, setFriendsNotInCrew] = useState([]);

  // Chat/Conversation tab state
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState(null);
  const [newMessage, setNewMessage] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);
  const [messagePage, setMessagePage] = useState(1);
  const [hasMoreMessages, setHasMoreMessages] = useState(true);

  // Add state for crew info
  const [crewInfo, setCrewInfo] = useState(null);
  const [crewInfoLoading, setCrewInfoLoading] = useState(false);
  const [crewInfoError, setCrewInfoError] = useState(null);

  // Current user state
  const [currentUserProfile, setCurrentUserProfile] = useState(null);

  // Add state for kick member functionality
  const [kickingMembers, setKickingMembers] = useState(new Set());

  // Background refresh state
  const [backgroundRefreshInterval, setBackgroundRefreshInterval] =
    useState(null);
  const [appState, setAppState] = useState(AppState.currentState);

  // Add state for join requests
  const [pendingJoinRequests, setPendingJoinRequests] = useState([]);
  const [joinRequestsLoading, setJoinRequestsLoading] = useState(false);
  const [joinRequestsError, setJoinRequestsError] = useState(null);
  const [joinRequestActionLoading, setJoinRequestActionLoading] = useState({}); // { [requestId]: boolean }

  useEffect(() => {
    // Trace component mount
    sendTrace(
      "navigation",
      "CrewDetails Screen Mount",
      "previous_screen",
      "CrewDetails",
      {
        crew_id: crewId,
        initial_tab: initialTab,
      },
      currentUserProfile,
    );

    if (crewId) {
      fetchCrewData();
    }
    fetchCurrentUserProfile();
  }, [crewId]);

  // Fetch current user profile
  const fetchCurrentUserProfile = async () => {
    try {
      const response = await apiService.account.getUserProfileOverview();
      setCurrentUserProfile(response);
    } catch (err) {
      console.error("Failed to fetch current user profile:", err);
    }
  };

  useEffect(() => {
    if (activeTab === "members" && crewId) {
      fetchFriendsNotInCrew();
    }
  }, [activeTab, crewId]);

  useEffect(() => {
    if (activeTab === "conversation" && crewId) {
      fetchMessages(true);
    }
  }, [activeTab, crewId]);

  // Background refresh for messages when on conversation tab
  useEffect(() => {
    if (activeTab === "conversation" && crewId) {
      // Set up background refresh every 5 seconds
      const interval = setInterval(() => {
        // Only refresh if app is active, not currently loading, and not sending a message
        if (appState === "active" && !messagesLoading && !sendingMessage) {
          fetchMessages(true, true); // silent = true for background refresh
        }
      }, 5000); // 5 second interval

      setBackgroundRefreshInterval(interval);

      // Cleanup function
      return () => {
        if (interval) {
          clearInterval(interval);
        }
        setBackgroundRefreshInterval(null);
      };
    } else {
      // Clear interval when not on conversation tab
      if (backgroundRefreshInterval) {
        clearInterval(backgroundRefreshInterval);
        setBackgroundRefreshInterval(null);
      }
    }
  }, [activeTab, crewId, messagesLoading, sendingMessage, appState]);

  // Listen for app state changes to pause/resume background refresh
  useEffect(() => {
    const handleAppStateChange = (nextAppState) => {
      setAppState(nextAppState);
    };

    const subscription = AppState.addEventListener(
      "change",
      handleAppStateChange,
    );

    return () => {
      if (subscription) {
        subscription.remove();
      }
    };
  }, []);

  // Cleanup background refresh on component unmount
  useEffect(() => {
    return () => {
      if (backgroundRefreshInterval) {
        clearInterval(backgroundRefreshInterval);
      }
    };
  }, []);

  // Add function to fetch crew info
  const fetchCrewInfo = async () => {
    try {
      setCrewInfoLoading(true);
      setCrewInfoError(null);
      const response = await apiService.social.crew.getCrewInfo(crewId);
      setCrewInfo(response.crew);
    } catch (err) {
      setCrewInfoError("Failed to load crew info.");
    } finally {
      setCrewInfoLoading(false);
    }
  };

  // Update the useEffect to fetch crew info when needed
  useEffect(() => {
    if (activeTab === "manage" || activeTab === "info") {
      fetchCrewInfo();
    }
  }, [activeTab, crewId]);

  // Fetch pending join requests
  const fetchPendingJoinRequests = async () => {
    setJoinRequestsLoading(true);
    setJoinRequestsError(null);
    try {
      const res = await apiService.social.crew.listPendingJoinRequests(crewId);
      setPendingJoinRequests(res.pending_requests || []);
    } catch (err) {
      setJoinRequestsError(
        err?.response?.data?.detail ||
          err.message ||
          "Failed to load join requests.",
      );
    } finally {
      setJoinRequestsLoading(false);
    }
  };

  // Accept join request
  const handleAcceptJoinRequest = async (requestId) => {
    setJoinRequestActionLoading((prev) => ({ ...prev, [requestId]: true }));
    try {
      await apiService.social.crew.acceptJoinRequest(crewId, requestId);
      fetchPendingJoinRequests();
    } catch (err) {
      Alert.alert(
        "Error",
        err?.response?.data?.detail ||
          err.message ||
          "Failed to accept join request.",
      );
    } finally {
      setJoinRequestActionLoading((prev) => ({
        ...prev,
        [requestId]: false,
      }));
    }
  };
  // Decline join request
  const handleDeclineJoinRequest = async (requestId) => {
    setJoinRequestActionLoading((prev) => ({ ...prev, [requestId]: true }));
    try {
      await apiService.social.crew.declineJoinRequest(crewId, requestId);
      fetchPendingJoinRequests();
    } catch (err) {
      Alert.alert(
        "Error",
        err?.response?.data?.detail ||
          err.message ||
          "Failed to decline join request.",
      );
    } finally {
      setJoinRequestActionLoading((prev) => ({
        ...prev,
        [requestId]: false,
      }));
    }
  };

  // Fetch join requests when manage tab is active
  useEffect(() => {
    if (activeTab === "manage" && crewId && crewData?.user_is_admin) {
      fetchPendingJoinRequests();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, crewId, crewData?.user_is_admin]);

  const fetchCrewData = async () => {
    const startTime = Date.now();

    try {
      setLoading(true);
      setError(null);

      // Trace data loading start
      sendTrace(
        "performance",
        "Fetch Crew Data Start",
        "CrewDetails",
        "loading",
        {
          crew_id: crewId,
          action: "fetch_crew_data_start",
        },
        currentUserProfile,
      );

      const response = await apiService.social.getCrewDetails(crewId);
      setCrewData(response.crew_details);

      // Trace successful data loading
      const loadTime = Date.now() - startTime;
      sendTrace(
        "performance",
        "Fetch Crew Data Success",
        "loading",
        "CrewDetails",
        {
          crew_id: crewId,
          load_time_ms: loadTime,
          action: "fetch_crew_data_success",
        },
        currentUserProfile,
      );
    } catch (err) {
      setError("Failed to load crew details.");

      // Trace failed data loading
      const loadTime = Date.now() - startTime;
      sendTrace(
        "error",
        "Fetch Crew Data Failed",
        "loading",
        "error",
        {
          crew_id: crewId,
          load_time_ms: loadTime,
          error_message: err.message,
          action: "fetch_crew_data_failed",
        },
        currentUserProfile,
      );
    } finally {
      setLoading(false);
    }
  };

  const fetchFriendsNotInCrew = async (query = "") => {
    setSearching(true);
    setInviteError(null);
    try {
      let res;
      if (query.trim()) {
        res = await apiService.social.crew.searchFriendsNotInCrew(
          crewId,
          query,
        );
      } else {
        res = await apiService.social.crew.getFriendsNotInCrew(crewId);
      }
      const friends = res.friends || [];
      setFriendsNotInCrew(friends);

      // Check invite status for each friend
      for (const friend of friends) {
        await checkInviteStatus(friend);
      }
    } catch (err) {
      setInviteError("Failed to load friends");
    } finally {
      setSearching(false);
    }
  };

  // Check invite status for a specific friend
  const checkInviteStatus = async (friend) => {
    try {
      const response = await apiService.social.crew.checkCrewInviteStatus(
        crewId,
        friend.username,
      );

      if (response.data.invite_exists && response.data.status === "pending") {
        setInviteStatusDetails((prev) => ({
          ...prev,
          [friend.user_id]: {
            status: "already_invited",
            request_id: response.data.invite_id,
            created_at: response.data.created_at,
          },
        }));
        setInviteStatus((prev) => ({
          ...prev,
          [friend.user_id]: "invited",
        }));
      } else if (response.data.is_member) {
        setInviteStatusDetails((prev) => ({
          ...prev,
          [friend.user_id]: {
            status: "already_member",
          },
        }));
        setInviteStatus((prev) => ({
          ...prev,
          [friend.user_id]: "member",
        }));
      } else {
        setInviteStatusDetails((prev) => ({
          ...prev,
          [friend.user_id]: {
            status: "not_invited",
          },
        }));
      }
    } catch (err) {
      console.error("Failed to check invite status for", friend.username, err);
      // If check fails, assume friend can be invited
      setInviteStatusDetails((prev) => ({
        ...prev,
        [friend.user_id]: {
          status: "not_invited",
        },
      }));
    }
  };

  const handleInvite = async (friend_user_id) => {
    setInviteStatus((prev) => ({ ...prev, [friend_user_id]: "loading" }));
    setInviteError(null);
    try {
      // Trace member invite
      sendTrace(
        "interaction",
        "Invite Friend to Crew",
        "members_tab",
        "invite_sent",
        {
          crew_id: crewId,
          friend_user_id: friend_user_id,
          action: "invite_friend",
        },
        currentUserProfile,
      );

      const response = await apiService.social.crew.inviteFriendToCrew(
        crewId,
        friend_user_id,
      );
      setInviteStatus((prev) => ({
        ...prev,
        [friend_user_id]: "invited",
      }));
      // Update details with new invite info if available
      if (response.request_id) {
        setInviteStatusDetails((prev) => ({
          ...prev,
          [friend_user_id]: {
            status: "already_invited",
            request_id: response.request_id,
            created_at: new Date().toISOString(),
          },
        }));
      }
    } catch (err) {
      // Trace failed invite
      sendTrace(
        "error",
        "Invite Friend to Crew Failed",
        "members_tab",
        "error",
        {
          crew_id: crewId,
          friend_user_id: friend_user_id,
          error_message: err.message,
          action: "invite_friend_failed",
        },
        currentUserProfile,
      );
      setInviteStatus((prev) => ({ ...prev, [friend_user_id]: "error" }));
      setInviteError(err?.response?.data?.detail || "Failed to invite friend.");
    }
  };

  const handleCancelInvite = async (friend_user_id) => {
    const inviteDetails = inviteStatusDetails[friend_user_id];
    if (!inviteDetails?.request_id) {
      setInviteError("No invite found to cancel.");
      return;
    }

    setInviteStatus((prev) => ({ ...prev, [friend_user_id]: "loading" }));
    setInviteError(null);
    try {
      await apiService.social.cancelCrewInvite(inviteDetails.request_id);
      setInviteStatus((prev) => ({
        ...prev,
        [friend_user_id]: undefined,
      }));
      setInviteStatusDetails((prev) => ({
        ...prev,
        [friend_user_id]: {
          status: "not_invited",
        },
      }));
    } catch (err) {
      setInviteStatus((prev) => ({
        ...prev,
        [friend_user_id]: "invited",
      }));
      setInviteError(err?.response?.data?.detail || "Failed to cancel invite.");
    }
  };

  const handleBack = () => {
    // Trace navigation back
    sendTrace(
      "navigation",
      "Back Navigation",
      "CrewDetails",
      "previous_screen",
      {
        crew_id: crewId,
        current_tab: activeTab,
        action: "back_navigation",
      },
      currentUserProfile,
    );

    if (navigation && navigation.goBack) navigation.goBack();
  };

  const handleMemberPress = (memberUsername) => {
    // Optionally implement member profile navigation
  };

  // Add kick member handler
  const handleKickMember = async (memberUserId, memberName) => {
    if (kickingMembers.has(memberUserId)) return;

    // Add confirmation before kicking
    showConfirmation(
      "Kick Member",
      `Are you sure you want to kick ${memberName} from the crew?`,
      async () => {
        // Trace kick member action
        sendTrace(
          "interaction",
          "Kick Member",
          "members_tab",
          "confirmation",
          {
            crew_id: crewId,
            member_user_id: memberUserId,
            member_name: memberName,
            action: "kick_member_confirmed",
          },
          currentUserProfile,
        );

        setKickingMembers((prev) => new Set([...prev, memberUserId]));

        try {
          await apiService.social.crew.kickMemberFromCrew(crewId, memberUserId);
          // Refresh crew data to reflect the change
          await fetchCrewData();

          // Trace successful kick
          sendTrace(
            "interaction",
            "Kick Member Success",
            "members_tab",
            "success",
            {
              crew_id: crewId,
              member_user_id: memberUserId,
              action: "kick_member_success",
            },
            currentUserProfile,
          );
        } catch (err) {
          console.error("Failed to kick member:", err);

          // Trace failed kick
          sendTrace(
            "error",
            "Kick Member Failed",
            "members_tab",
            "error",
            {
              crew_id: crewId,
              member_user_id: memberUserId,
              error_message: err.message,
              action: "kick_member_failed",
            },
            currentUserProfile,
          );

          showError("Error", "Failed to kick member. Please try again.");
        } finally {
          setKickingMembers((prev) => {
            const newSet = new Set(prev);
            newSet.delete(memberUserId);
            return newSet;
          });
        }
      },
      () => {
        // Cancel callback - do nothing
      },
    );
  };

  // Chat/messaging functions
  const fetchMessages = async (reset = false, silent = false) => {
    try {
      // Only show loading state if not a silent background refresh
      if (!silent) {
        setMessagesLoading(true);
      }
      setMessagesError(null);
      const page = reset ? 1 : messagePage;
      const response = await apiService.social.crew.getCrewMessages(
        crewId,
        page,
        20,
      );

      if (reset) {
        setMessages(response.messages || []);
        setMessagePage(1);
      } else {
        setMessages((prev) => [...prev, ...(response.messages || [])]);
      }

      setHasMoreMessages((response.messages || []).length === 20);
      if (!reset) {
        setMessagePage((prev) => prev + 1);
      }
    } catch (err) {
      // Only set error state if not a silent refresh
      if (!silent) {
        setMessagesError("Failed to load messages");
      }
      console.error("Failed to fetch messages:", err);
    } finally {
      if (!silent) {
        setMessagesLoading(false);
      }
    }
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || sendingMessage) return;

    try {
      // Trace message sending
      sendTrace(
        "interaction",
        "Send Crew Message",
        "conversation_tab",
        "message_sent",
        {
          crew_id: crewId,
          message_length: newMessage.trim().length,
          action: "send_message",
        },
        currentUserProfile,
      );

      setSendingMessage(true);
      await apiService.social.crew.sendCrewMessage(crewId, {
        content: newMessage.trim(),
      });
      setNewMessage("");
      Keyboard.dismiss(); // Dismiss keyboard after sending
      // Refresh messages to show the new message
      await fetchMessages(true);
    } catch (err) {
      console.error("Failed to send message:", err);
      // Trace failed message sending
      sendTrace(
        "error",
        "Send Crew Message Failed",
        "conversation_tab",
        "error",
        {
          crew_id: crewId,
          error_message: err.message,
          action: "send_message_failed",
        },
        currentUserProfile,
      );
      // Optionally show error feedback to user
    } finally {
      setSendingMessage(false);
    }
  };

  const loadMoreMessages = () => {
    if (!messagesLoading && hasMoreMessages) {
      fetchMessages(false);
    }
  };

  // Tab bar
  const renderTabs = () => {
    if (!crewData) return null;
    const isAdmin = crewData.user_is_admin;
    const tabs = [
      {
        key: "conversation",
        label: "Chat",
        icon: "chatbubble-ellipses-outline",
      },
      { key: "members", label: "Members", icon: "people-outline" },
    ];
    if (isAdmin) {
      tabs.push({
        key: "manage",
        label: "Manage",
        icon: "settings-outline",
      });
    } else {
      tabs.push({
        key: "info",
        label: "Info",
        icon: "information-circle-outline",
      });
    }
    return (
      <View style={styles.pillTabBar}>
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[
              styles.pillTabButton,
              activeTab === tab.key && styles.pillTabButtonActive,
            ]}
            onPress={() => {
              // Trace tab switching
              sendTrace(
                "interaction",
                "Tab Switch",
                activeTab,
                tab.key,
                {
                  crew_id: crewId,
                  from_tab: activeTab,
                  to_tab: tab.key,
                },
                currentUserProfile,
              );
              setActiveTab(tab.key);
            }}
            activeOpacity={0.85}
          >
            <Ionicons
              name={tab.icon}
              size={18}
              color={activeTab === tab.key ? "#fff" : "#fff"}
              style={{ marginRight: 6 }}
            />
            <Text
              style={[
                styles.pillTabButtonText,
                activeTab === tab.key && styles.pillTabButtonTextActive,
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  // Conversation tab with real chat - IMPROVED MESSAGE RENDERING
  const renderConversationTab = () => {
    const renderMessage = ({ item }) => {
      // Proper current user identification using username comparison
      const isCurrentUser =
        currentUserProfile &&
        item.sender &&
        item.sender.username === currentUserProfile.username;

      // Check if this is an event message
      const isEventMessage = item.event && item.event.event_id;

      return (
        <View
          style={[
            styles.messageContainer,
            isCurrentUser ? styles.messageRight : styles.messageLeft,
          ]}
        >
          {/* For current user: Profile photo below all messages */}
          {isCurrentUser ? (
            <View style={styles.eventMessageLayout}>
              {/* Message bubble */}
              <View
                style={[
                  styles.messageBubble,
                  styles.messageBubbleSelf,
                  isEventMessage && styles.eventMessageBubble,
                ]}
              >
                {/* Event content */}
                {isEventMessage && (
                  <TouchableOpacity
                    style={styles.eventContainer}
                    onPress={() => {
                      // Navigate to event details
                      navigation.navigate("EventDetails", {
                        eventId: item.event.event_id,
                      });
                    }}
                    activeOpacity={0.8}
                  >
                    {item.event.header_image && (
                      <Image
                        source={{
                          uri: item.event.header_image,
                        }}
                        style={styles.eventHeaderImage}
                        resizeMode="cover"
                      />
                    )}
                    <View style={styles.eventInfo}>
                      <Text
                        style={styles.eventTitle}
                        numberOfLines={2}
                        ellipsizeMode="tail"
                      >
                        {item.event.title}
                      </Text>
                      <View style={styles.eventBadge}>
                        <Ionicons name="calendar" size={12} color="#008d95" />
                        <Text style={styles.eventBadgeText}>Event</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                )}

                {/* Text content (if any) */}
                {item.content && item.content.trim() && (
                  <View style={styles.messageContent}>
                    <Text
                      style={[
                        styles.messageText,
                        styles.messageTextSelf,
                        isEventMessage && styles.eventMessageText,
                      ]}
                    >
                      {item.content}
                    </Text>
                  </View>
                )}

                {/* Message time */}
                <Text style={[styles.messageTime, styles.messageTimeSelf]}>
                  {new Date(item.created_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Text>
              </View>

              {/* Profile photo below all messages */}
              <View style={styles.eventAvatarContainer}>
                {currentUserProfile?.profile_photo ? (
                  <Image
                    source={{
                      uri: currentUserProfile.profile_photo,
                    }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarText}>
                      {currentUserProfile?.first_name
                        ?.charAt(0)
                        ?.toUpperCase() || "?"}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          ) : (
            /* For other users: Profile photo below all messages */
            <View style={styles.eventMessageLayoutOther}>
              {/* Message bubble */}
              <View
                style={[
                  styles.messageBubble,
                  styles.messageBubbleOther,
                  isEventMessage && styles.eventMessageBubble,
                ]}
              >
                {/* Sender name for others */}
                <Text style={styles.messageSender}>
                  {item.sender?.first_name && item.sender?.last_name
                    ? `${item.sender.first_name} ${item.sender.last_name}`
                    : item.sender?.username || "Unknown"}
                </Text>

                {/* Event content */}
                {isEventMessage && (
                  <TouchableOpacity
                    style={styles.eventContainer}
                    onPress={() => {
                      // Navigate to event details
                      navigation.navigate("EventDetails", {
                        eventId: item.event.event_id,
                      });
                    }}
                    activeOpacity={0.8}
                  >
                    {item.event.header_image && (
                      <Image
                        source={{
                          uri: item.event.header_image,
                        }}
                        style={styles.eventHeaderImage}
                        resizeMode="cover"
                      />
                    )}
                    <View style={styles.eventInfo}>
                      <Text
                        style={styles.eventTitle}
                        numberOfLines={2}
                        ellipsizeMode="tail"
                      >
                        {item.event.title}
                      </Text>
                      <View style={styles.eventBadge}>
                        <Ionicons name="calendar" size={12} color="#008d95" />
                        <Text style={styles.eventBadgeText}>Event</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                )}

                {/* Text content (if any) */}
                {item.content && item.content.trim() && (
                  <View style={styles.messageContent}>
                    <Text
                      style={[
                        styles.messageText,
                        styles.messageTextOther,
                        isEventMessage && styles.eventMessageText,
                      ]}
                    >
                      {item.content}
                    </Text>
                  </View>
                )}

                {/* Message time */}
                <Text style={[styles.messageTime, styles.messageTimeOther]}>
                  {new Date(item.created_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Text>
              </View>

              {/* Profile photo below all messages */}
              <View style={styles.eventAvatarContainerOther}>
                {item.sender?.profile_photo ? (
                  <Image
                    source={{
                      uri: item.sender.profile_photo,
                    }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarText}>
                      {item.sender?.first_name?.charAt(0)?.toUpperCase() || "?"}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          )}
        </View>
      );
    };

    if (messagesLoading && messages.length === 0) {
      return (
        <View style={styles.tabContentCenter}>
          <ActivityIndicator size="large" color="#008d95" />
          <Text style={styles.loadingText}>Loading messages...</Text>
        </View>
      );
    }

    if (messagesError) {
      return (
        <View style={styles.tabContentCenter}>
          <Ionicons name="alert-circle-outline" size={48} color="#FF3B30" />
          <Text style={styles.errorTitle}>Failed to Load Messages</Text>
          <Text style={styles.errorText}>{messagesError}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => fetchMessages(true)}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <KeyboardAvoidingView
        style={styles.chatContainer}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 160 : 0}
      >
        <View style={styles.messagesContainer}>
          {messages.length === 0 ? (
            <View style={styles.emptyMessagesContainer}>
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={48}
                color="#008d95"
              />
              <Text style={styles.emptyMessagesTitle}>No messages yet</Text>
              <Text style={styles.emptyMessagesText}>
                Be the first to start the conversation!
              </Text>
            </View>
          ) : (
            <FlatList
              data={messages}
              keyExtractor={(item) =>
                item.id || item.message_id || Math.random().toString()
              }
              renderItem={renderMessage}
              style={styles.messagesList}
              contentContainerStyle={{ paddingBottom: 8 }}
              inverted
              onEndReached={loadMoreMessages}
              onEndReachedThreshold={0.5}
              ListFooterComponent={
                messagesLoading && messages.length > 0 ? (
                  <View style={styles.loadingMore}>
                    <ActivityIndicator size="small" color="#008d95" />
                  </View>
                ) : null
              }
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            />
          )}
        </View>

        <View style={styles.messageInputContainer}>
          <View style={styles.messageInputWrapper}>
            <TextInput
              style={styles.messageInput}
              placeholder="Type a message..."
              placeholderTextColor="rgba(255, 255, 255, 0.6)"
              value={newMessage}
              onChangeText={setNewMessage}
              multiline
              maxLength={1000}
              returnKeyType="send"
              onSubmitEditing={sendMessage}
              editable={!sendingMessage}
              blurOnSubmit={false}
            />
            <TouchableOpacity
              style={[
                styles.sendButton,
                (!newMessage.trim() || sendingMessage) &&
                  styles.sendButtonDisabled,
              ]}
              onPress={sendMessage}
              disabled={!newMessage.trim() || sendingMessage}
            >
              {sendingMessage ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons name="send" size={20} color="#fff" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    );
  };

  // Members tab
  const renderMembersTab = () => (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1 }}
      keyboardVerticalOffset={100}
    >
      <ScrollView
        style={styles.membersList}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsHorizontalScrollIndicator={false}
      >
        {/* Members List */}
        <Text style={styles.sectionTitle}>Members</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
        >
          {(crewData.members || []).map((member) => {
            const isCurrentUser =
              currentUserProfile &&
              member.user.user_id === currentUserProfile.user_id;
            const isKicking = kickingMembers.has(member.user.user_id);
            const canKick = crewData.user_is_admin && !isCurrentUser;

            return (
              <TouchableOpacity
                key={member.user.user_id}
                style={styles.memberCard}
                onPress={() => handleMemberPress(member.user.username)}
                activeOpacity={0.7}
              >
                {/* Kick icon for admins (only for other members) */}
                {canKick && (
                  <TouchableOpacity
                    style={styles.kickIcon}
                    onPress={() =>
                      handleKickMember(
                        member.user.user_id,
                        `${member.user.first_name} ${member.user.last_name}`,
                      )
                    }
                    disabled={isKicking}
                    activeOpacity={0.7}
                  >
                    {isKicking ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Ionicons name="person-remove" size={16} color="#fff" />
                    )}
                  </TouchableOpacity>
                )}

                <Image
                  source={{
                    uri: member.profile.profile_photo,
                  }}
                  style={styles.memberPhoto}
                />
                <Text style={styles.memberName} numberOfLines={1}>
                  {member.user.first_name} {member.user.last_name}
                </Text>
                {member.membership_details.is_admin && (
                  <View style={styles.adminBadge}>
                    <Text style={styles.adminBadgeText}>Admin</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        {/* Search and Invite Friends */}
        <Text style={[styles.sectionTitle, { marginTop: 24 }]}>
          Invite Friends
        </Text>
        <View style={styles.searchBarContainer}>
          <View style={styles.searchBar}>
            <Ionicons
              name="search"
              size={20}
              color="#8E8E93"
              style={styles.searchIcon}
            />
            <TextInput
              style={styles.searchInput}
              placeholder="Search friends to invite..."
              placeholderTextColor="#8E8E93"
              value={search}
              onChangeText={(v) => {
                setSearch(v);
                fetchFriendsNotInCrew(v);
              }}
              returnKeyType="search"
              onSubmitEditing={() => fetchFriendsNotInCrew(search)}
            />
            {search.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setSearch("");
                  fetchFriendsNotInCrew("");
                }}
                style={styles.clearButton}
              >
                <Ionicons name="close-circle" size={20} color="#8E8E93" />
              </TouchableOpacity>
            )}
          </View>
        </View>
        {searching ? (
          <View style={styles.centered}>
            <ActivityIndicator size="small" color="#008d95" />
          </View>
        ) : inviteError ? (
          <View style={styles.centered}>
            <Text style={styles.error}>{inviteError}</Text>
          </View>
        ) : (
          <View style={styles.inviteContainer}>
            {friendsNotInCrew.length === 0 && search.trim() ? (
              <Text style={styles.emptyText}>No friends found.</Text>
            ) : (
              friendsNotInCrew.map((friend) => (
                <View key={friend.user_id} style={styles.inviteRow}>
                  <Image
                    source={{
                      uri:
                        friend.profile_photo ||
                        "https://via.placeholder.com/60",
                    }}
                    style={styles.inviteAvatar}
                  />
                  <View style={styles.inviteInfo}>
                    <Text style={styles.inviteName}>
                      {friend.first_name} {friend.last_name}
                    </Text>
                    <Text style={styles.inviteUsername}>
                      @{friend.username}
                    </Text>
                  </View>
                  {inviteStatus[friend.user_id] === "member" ? (
                    <View style={[styles.inviteButton, styles.memberButton]}>
                      <Text style={styles.inviteButtonText}>Member</Text>
                    </View>
                  ) : inviteStatusDetails[friend.user_id]?.status ===
                      "already_invited" &&
                    inviteStatus[friend.user_id] === "invited" ? (
                    <TouchableOpacity
                      style={[styles.inviteButton, styles.cancelButton]}
                      onPress={() => handleCancelInvite(friend.user_id)}
                      disabled={inviteStatus[friend.user_id] === "loading"}
                    >
                      {inviteStatus[friend.user_id] === "loading" ? (
                        <ActivityIndicator color="#fff" />
                      ) : (
                        <Text style={styles.inviteButtonText}>Cancel</Text>
                      )}
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={styles.inviteButton}
                      onPress={() => handleInvite(friend.user_id)}
                      disabled={inviteStatus[friend.user_id] === "loading"}
                    >
                      {inviteStatus[friend.user_id] === "loading" ? (
                        <ActivityIndicator color="#fff" />
                      ) : inviteStatus[friend.user_id] === "invited" &&
                        inviteStatusDetails[friend.user_id]?.status !==
                          "already_invited" ? (
                        <Ionicons name="checkmark" size={20} color="#fff" />
                      ) : (
                        <Text style={styles.inviteButtonText}>Invite</Text>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );

  // Manage tab with edit button
  const renderManageTab = () => (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
      >
        {/* Pending Join Requests Section */}
        {crewData?.user_is_admin && (
          <View style={{ marginBottom: 24 }}>
            <Text
              style={{
                color: "#fff",
                fontSize: 18,
                fontFamily: getFont("bold"),
                marginBottom: 8,
              }}
            >
              Pending Join Requests
            </Text>
            {joinRequestsLoading ? (
              <ActivityIndicator size="small" color="#008d95" />
            ) : joinRequestsError ? (
              <Text
                style={{
                  color: "#FF3B30",
                  fontFamily: getFont("regular"),
                }}
              >
                {joinRequestsError}
              </Text>
            ) : pendingJoinRequests.length === 0 ? (
              <Text
                style={{
                  color: "#aaa",
                  fontFamily: getFont("regular"),
                }}
              >
                No pending requests.
              </Text>
            ) : (
              pendingJoinRequests.map((req) => (
                <View
                  key={req.requestId}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    marginBottom: 12,
                    backgroundColor: "rgba(255,255,255,0.06)",
                    borderRadius: 12,
                    padding: 12,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        color: "#fff",
                        fontFamily: getFont("bold"),
                        fontSize: 16,
                      }}
                    >
                      {req.username}
                    </Text>
                    <Text
                      style={{
                        color: "#aaa",
                        fontFamily: getFont("regular"),
                        fontSize: 13,
                      }}
                    >
                      Requested: {new Date(req.created_at).toLocaleString()}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={{
                      backgroundColor: "#008d95",
                      borderRadius: 8,
                      paddingVertical: 6,
                      paddingHorizontal: 14,
                      marginRight: 8,
                    }}
                    onPress={() => handleAcceptJoinRequest(req.requestId)}
                    disabled={joinRequestActionLoading[req.requestId]}
                  >
                    {joinRequestActionLoading[req.requestId] ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Text
                        style={{
                          color: "#fff",
                          fontFamily: getFont("semibold"),
                        }}
                      >
                        Accept
                      </Text>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{
                      backgroundColor: "#FF3B30",
                      borderRadius: 8,
                      paddingVertical: 6,
                      paddingHorizontal: 14,
                    }}
                    onPress={() => handleDeclineJoinRequest(req.requestId)}
                    disabled={joinRequestActionLoading[req.requestId]}
                  >
                    {joinRequestActionLoading[req.requestId] ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Text
                        style={{
                          color: "#fff",
                          fontFamily: getFont("semibold"),
                        }}
                      >
                        Decline
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        )}
        {crewInfoLoading ? (
          <View style={styles.tabContentCenter}>
            <ActivityIndicator size="large" color="#008d95" />
            <Text style={styles.loadingText}>Loading crew info...</Text>
          </View>
        ) : crewInfoError ? (
          <View style={styles.tabContentCenter}>
            <Ionicons name="alert-circle-outline" size={48} color="#FF3B30" />
            <Text style={styles.errorTitle}>Failed to Load</Text>
            <Text style={styles.errorText}>{crewInfoError}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={fetchCrewInfo}
            >
              <Text style={styles.retryButtonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : crewInfo ? (
          <View>
            {/* Crew Image with Edit Icon */}
            {crewInfo.crew_image && (
              <View style={styles.crewImageContainer}>
                <Image
                  source={{ uri: crewInfo.crew_image }}
                  style={styles.crewImage}
                />
                <TouchableOpacity
                  style={styles.editIcon}
                  onPress={() => openEditPopup("image")}
                  disabled={editPopupVisible && editField !== "image"}
                >
                  <Ionicons name="pencil" size={16} color="#fff" />
                </TouchableOpacity>
              </View>
            )}

            {/* Crew Name with Edit Icon */}
            <View style={styles.nameContainer}>
              <Text style={styles.crewInfoName}>{crewInfo.name}</Text>
              <TouchableOpacity
                style={styles.editIcon}
                onPress={() => openEditPopup("name")}
                disabled={editPopupVisible && editField !== "name"}
              >
                <Ionicons name="pencil" size={16} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Crew Bio with Edit Icon */}
            {crewInfo.bio && (
              <View style={styles.bioContainer}>
                <Text style={styles.crewInfoBio}>{crewInfo.bio}</Text>
                <TouchableOpacity
                  style={styles.editIcon}
                  onPress={() => openEditPopup("bio")}
                  disabled={editPopupVisible && editField !== "bio"}
                >
                  <Ionicons name="pencil" size={16} color="#fff" />
                </TouchableOpacity>
              </View>
            )}

            {/* Creator Info */}
            <View style={styles.creatorContainer}>
              <Text style={styles.creatorLabel}>Created by</Text>
              <Text style={styles.creatorName}>
                {crewInfo.created_by.first_name} {crewInfo.created_by.last_name}
              </Text>
              <Text style={styles.creatorUsername}>
                @{crewInfo.created_by.username}
              </Text>
            </View>

            {/* Created Date */}
            <View style={styles.dateContainer}>
              <Text style={styles.dateLabel}>Created</Text>
              <Text style={styles.dateText}>
                {formatDate(crewInfo.created_at)}
              </Text>
            </View>
          </View>
        ) : null}
      </ScrollView>

      {/* Fixed Action Button at Bottom */}
      <View style={styles.fixedEditButtonContainer}>
        {/* Removed editMode and actionButtonsContainer */}
        <TouchableOpacity style={styles.editButton}>
          <Text style={styles.editButtonText}>Edit</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // Info tab without edit button
  const renderInfoTab = () => (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
      {crewInfoLoading ? (
        <View style={styles.tabContentCenter}>
          <ActivityIndicator size="large" color="#008d95" />
          <Text style={styles.loadingText}>Loading crew info...</Text>
        </View>
      ) : crewInfoError ? (
        <View style={styles.tabContentCenter}>
          <Ionicons name="alert-circle-outline" size={48} color="#FF3B30" />
          <Text style={styles.errorTitle}>Failed to Load</Text>
          <Text style={styles.errorText}>{crewInfoError}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={fetchCrewInfo}>
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : crewInfo ? (
        <View>
          {/* Crew Image */}
          {crewInfo.crew_image && (
            <View style={styles.crewImageContainer}>
              <Image
                source={{ uri: crewInfo.crew_image }}
                style={styles.crewImage}
              />
            </View>
          )}

          {/* Crew Name */}
          <Text style={styles.crewInfoName}>{crewInfo.name}</Text>

          {/* Crew Bio */}
          {crewInfo.bio && (
            <Text style={styles.crewInfoBio}>{crewInfo.bio}</Text>
          )}

          {/* Creator Info */}
          <View style={styles.creatorContainer}>
            <Text style={styles.creatorLabel}>Created by</Text>
            <Text style={styles.creatorName}>
              {crewInfo.created_by.first_name} {crewInfo.created_by.last_name}
            </Text>
            <Text style={styles.creatorUsername}>
              @{crewInfo.created_by.username}
            </Text>
          </View>

          {/* Created Date */}
          <View style={styles.dateContainer}>
            <Text style={styles.dateLabel}>Created</Text>
            <Text style={styles.dateText}>
              {formatDate(crewInfo.created_at)}
            </Text>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );

  // Add helper function to format date
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const day = date.getDate();
    const month = date.toLocaleDateString("en-US", { month: "long" });
    const year = date.getFullYear();

    // Add ordinal suffix to day
    const getOrdinalSuffix = (day) => {
      if (day > 3 && day < 21) return "th";
      switch (day % 10) {
        case 1:
          return "st";
        case 2:
          return "nd";
        case 3:
          return "rd";
        default:
          return "th";
      }
    };

    return `${day}${getOrdinalSuffix(day)} ${month}, ${year}`;
  };

  // --- Animated Edit Popup ---
  const SCREEN_HEIGHT = Dimensions.get("window").height;
  const MODAL_MIN_HEIGHT = SCREEN_HEIGHT * 0.3;
  const MODAL_MAX_HEIGHT = SCREEN_HEIGHT * 0.9;
  const MODAL_DEFAULT_HEIGHT = SCREEN_HEIGHT * 0.8;
  const MAX_UPWARD_MOVEMENT =
    ((MODAL_MAX_HEIGHT - MODAL_DEFAULT_HEIGHT) / SCREEN_HEIGHT) * SCREEN_HEIGHT;
  const MAX_DOWNWARD_MOVEMENT = SCREEN_HEIGHT;

  // Add state for edit popup
  const [editPopupVisible, setEditPopupVisible] = useState(false);
  const [editField, setEditField] = useState(null); // "image" | "name" | "bio"
  const [editValue, setEditValue] = useState(""); // string or file
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState("");

  const openEditPopup = (field) => {
    setEditField(field);
    setEditError("");
    setEditLoading(false);
    if (field === "image") {
      setEditValue(null);
    } else if (field === "name") {
      setEditValue(crewInfo?.name || "");
    } else if (field === "bio") {
      setEditValue(crewInfo?.bio || "");
    }
    setEditPopupVisible(true);
  };
  const closeEditPopup = () => {
    setEditPopupVisible(false);
    setEditField(null);
    setEditValue("");
    setEditError("");
    setEditLoading(false);
  };
  const handleEditSubmit = async () => {
    setEditLoading(true);
    setEditError("");
    try {
      if (editField === "image") {
        if (!editValue) throw new Error("Please select an image.");
        await apiService.social.crew.editCrewImage(crewId, editValue);
      } else if (editField === "name") {
        if (!editValue.trim()) throw new Error("Name cannot be empty.");
        await apiService.social.crew.editCrewName(crewId, editValue.trim());
      } else if (editField === "bio") {
        if (!editValue.trim()) throw new Error("Bio cannot be empty.");
        await apiService.social.crew.editCrewBio(crewId, editValue.trim());
      }
      await fetchCrewInfo();
      closeEditPopup();
    } catch (err) {
      setEditError(
        err?.response?.data?.detail || err.message || "Failed to update.",
      );
    } finally {
      setEditLoading(false);
    }
  };

  const insets = useSafeAreaInsets();

  return (
    <TransparentSafeAreaView style={styles.container} edges={["top"]}>
      {/* Background Image with Blur */}
      {crewInfo?.crew_image && (
        <ImageBackground
          source={{ uri: crewInfo.crew_image }}
          style={styles.backgroundImage}
          blurRadius={15}
        >
          <View style={styles.backgroundOverlay} />
        </ImageBackground>
      )}

      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Platform.OS === "android" ? insets.top + 20 : 24,
          },
        ]}
      >
        <TouchableOpacity style={styles.backButton} onPress={handleBack}>
          <Ionicons name="arrow-back" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1} ellipsizeMode="tail">
          {crewData?.name}
        </Text>
        <View style={styles.headerRight}>
          <TouchableOpacity>
            <Ionicons name="ellipsis-vertical" size={28} color="#FFF" />
          </TouchableOpacity>
        </View>
      </View>
      {/* Tabs */}
      {renderTabs()}
      {/* Content */}
      <View style={styles.content}>
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#FFFFFF" />
            <Text style={styles.loadingText}>Loading crew details...</Text>
          </View>
        ) : error ? (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle-outline" size={60} color="#FF3B30" />
            <Text style={styles.errorTitle}>Failed to Load</Text>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={fetchCrewData}
            >
              <Text style={styles.retryButtonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : crewData ? (
          <>
            {activeTab === "conversation" && renderConversationTab()}
            {activeTab === "members" && renderMembersTab()}
            {activeTab === "manage" &&
              crewData?.user_is_admin &&
              renderManageTab()}
            {activeTab === "info" &&
              !crewData?.user_is_admin &&
              renderInfoTab()}
            <CrewEditingPopup
              visible={editPopupVisible}
              onClose={closeEditPopup}
              field={editField}
              value={editValue}
              onChange={setEditValue}
              onSubmit={handleEditSubmit}
              loading={editLoading}
              error={editError}
              previewImage={crewInfo?.crew_image}
            />
          </>
        ) : null}
      </View>
    </TransparentSafeAreaView>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    zIndex: 10,
  },
  backButton: {
    padding: 8,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 25,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#FFF",
    fontFamily: getFont("bold"),
    flex: 1,
    textAlign: "center",
    marginHorizontal: 8,
  },
  headerRight: {
    padding: 8,
  },
  content: {
    flex: 1,
    zIndex: 5,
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
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
  },
  errorText: {
    fontSize: 16,
    color: "#FFFFFF",
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
  retryButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    marginTop: 8,
  },
  retryButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
    fontFamily: getFont("semibold"),
  },
  scrollContent: {
    flex: 1,
    paddingHorizontal: 16,
  },
  crewHeader: {
    marginBottom: 24,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  crewInfo: {
    flex: 1,
  },
  crewName: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 8,
    fontFamily: getFont("bold"),
  },
  crewBio: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.8)",
    marginBottom: 12,
    fontFamily: getFont("regular"),
    lineHeight: 22,
  },
  crewCreatedBy: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.6)",
    fontFamily: getFont("regular"),
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: 24,
    paddingVertical: 16,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 20,
  },
  statItem: {
    alignItems: "center",
  },
  statNumber: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
  },
  statLabel: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.7)",
    marginTop: 4,
    fontFamily: getFont("regular"),
  },
  actionsContainerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 16,
  },
  actionJoinButton: {
    backgroundColor: "rgb(0, 127, 150)",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "50%",
  },
  actionJoinButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: getFont("semibold"),
  },
  actionLeaveButton: {
    backgroundColor: "#FF3B30",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "50%",
  },
  actionLeaveButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: getFont("semibold"),
  },
  actionShareButton: {
    backgroundColor: "transparent",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    borderWidth: 3,
    borderColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "50%",
  },
  actionShareButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: getFont("semibold"),
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 12,
    fontFamily: getFont("bold"),
  },
  horizontalScroll: {
    paddingHorizontal: 16,
  },
  eventCard: {
    width: 160,
    marginHorizontal: 5,
    borderRadius: 12,
    overflow: "hidden",
  },
  eventImage: {
    width: "100%",
    height: 120,
    borderRadius: 12,
  },
  eventInfo: {
    padding: 12,
  },
  eventTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "bold",
    marginBottom: 4,
    fontFamily: getFont("semibold"),
  },
  eventSender: {
    color: "rgba(255, 255, 255, 0.7)",
    fontSize: 12,
    fontFamily: getFont("regular"),
  },
  memberCard: {
    width: 100,
    alignItems: "center",
    gap: 8,
    position: "relative",
  },
  memberPhoto: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  memberName: {
    color: "#FFFFFF",
    fontSize: 12,
    fontFamily: getFont("semibold"),
    textAlign: "center",
  },
  adminBadge: {
    position: "absolute",
    top: 0,
    right: 0,
    backgroundColor: "#FF9500",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  adminBadgeText: {
    color: "#FFFFFF",
    fontSize: 8,
    fontFamily: getFont("bold"),
  },
  kickIcon: {
    position: "absolute",
    top: 0,
    right: -5,
    backgroundColor: "#FF3B30",
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: "#101214",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 8,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabButtonActive: {
    borderBottomColor: "#008d95",
  },
  tabButtonText: {
    color: "#8E8E93",
    fontSize: 16,
    fontFamily: getFont("medium"),
  },
  tabButtonTextActive: {
    color: "#008d95",
    fontFamily: getFont("bold"),
  },
  tabContentCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  tabContentTitle: {
    color: "#fff",
    fontSize: 22,
    fontFamily: getFont("bold"),
    marginTop: 16,
    marginBottom: 8,
  },
  tabContentText: {
    color: "#8E8E93",
    fontSize: 16,
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
  searchInviteContainer: {
    marginBottom: 16,
    marginTop: 8,
  },
  searchInput: {
    backgroundColor: "transparent",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: getFont("regular"),
    width: "100%",
  },
  inviteRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  inviteAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
  },
  inviteInfo: {
    flex: 1,
  },
  inviteName: {
    color: "#fff",
    fontSize: 16,
    fontFamily: getFont("bold"),
  },
  inviteUsername: {
    color: "#8E8E93",
    fontSize: 14,
  },
  inviteButton: {
    backgroundColor: "#008d95",
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 80,
  },
  cancelButton: {
    backgroundColor: "#FF3B30",
  },
  memberButton: {
    backgroundColor: "rgba(255, 255, 255, 0.3)",
  },
  inviteButtonText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: getFont("bold"),
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  error: {
    color: "#FF3B30",
    fontSize: 16,
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
  emptyText: {
    color: "#8E8E93",
    fontSize: 16,
    fontFamily: getFont("regular"),
    textAlign: "center",
    marginTop: 16,
  },
  pillTabBar: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 30,
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
    padding: 4,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
  },
  pillTabButton: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 24,
    backgroundColor: "transparent",
    justifyContent: "center",
  },
  pillTabButtonActive: {
    backgroundColor: "#008d95",
  },
  pillTabButtonText: {
    color: "#8E8E93",
    fontSize: 16,
    fontFamily: getFont("medium"),
  },
  pillTabButtonTextActive: {
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  searchBarContainer: {
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.16)",
    borderRadius: 30,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0)",
  },
  searchIcon: {
    marginRight: 8,
  },
  clearButton: {
    marginLeft: 8,
    padding: 4,
  },
  membersList: {
    flex: 1,
    paddingHorizontal: 16,
  },
  inviteContainer: {
    gap: 16,
    paddingTop: 16,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
  },
  crewImageContainer: {
    alignItems: "center",
    marginBottom: 20,
    position: "relative",
  },
  crewImage: {
    width: 250,
    height: 250,
    borderRadius: 125,
  },
  crewInfoName: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#FFFFFF",
    textAlign: "center",
    marginBottom: 12,
    fontFamily: getFont("bold"),
  },
  crewInfoBio: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.8)",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 22,
    fontFamily: getFont("regular"),
  },
  creatorContainer: {
    padding: 16,
    marginBottom: 16,
  },
  creatorLabel: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.6)",
    marginBottom: 4,
    fontFamily: getFont("regular"),
  },
  creatorName: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 2,
    fontFamily: getFont("bold"),
  },
  creatorUsername: {
    fontSize: 14,
    color: "#fff",
    fontFamily: getFont("medium"),
  },
  dateContainer: {
    padding: 16,
    marginBottom: 24,
  },
  dateLabel: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.6)",
    marginBottom: 4,
    fontFamily: getFont("regular"),
  },
  dateText: {
    fontSize: 16,
    color: "#FFFFFF",
    fontFamily: getFont("medium"),
  },
  editButton: {
    backgroundColor: "#008d95",
    borderRadius: 25,
    paddingVertical: 16,
    paddingHorizontal: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  editButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  fixedEditButtonContainer: {
    position: "absolute",
    bottom: Platform.OS === "android" ? 30 : 0,
    left: 0,
    right: 0,
    padding: 16,
    zIndex: 10,
  },
  container: {
    flex: 1,
    position: "relative",
  },
  nameContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    gap: 8,
  },
  bioContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "center",
    marginBottom: 24,
    gap: 8,
  },
  editIcon: {
    backgroundColor: "rgba(0, 141, 149, 0.95)",
    borderRadius: 18,
    padding: 8,
    position: "absolute",
    bottom: 12,
    right: 12,
    shadowColor: "#008d95",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: "#181A20",
    borderRadius: 20,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 10,
    maxWidth: "90%",
    width: "100%",
  },
  dragHandle: {
    width: 40,
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    borderRadius: 2,
    marginBottom: 12,
  },
  headerContent: {
    flex: 1,
  },
  title: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  closeButton: {
    padding: 8,
  },
  backgroundImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: width,
    height: Dimensions.get("window").height,
  },
  backgroundOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  // Chat/messaging styles
  chatContainer: {
    flex: 1,
    backgroundColor: "transparent",
  },
  messagesContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  messagesList: {
    flex: 1,
  },
  emptyMessagesContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  emptyMessagesTitle: {
    color: "#fff",
    fontSize: 22,
    fontFamily: getFont("bold"),
    marginTop: 16,
    marginBottom: 8,
  },
  emptyMessagesText: {
    color: "#8E8E93",
    fontSize: 16,
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
  messageContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginVertical: 6,
    paddingHorizontal: 4,
    maxWidth: "85%",
  },
  messageLeft: {
    alignSelf: "flex-start",
  },
  messageRight: {
    alignSelf: "flex-end",
    flexDirection: "row",
  },
  senderAvatar: {
    marginHorizontal: 8,
    marginBottom: 4,
  },
  avatarImage: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  avatarPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#fff",
    fontSize: 14,
    fontFamily: getFont("bold"),
  },
  messageSender: {
    color: "#8E8E93",
    fontSize: 12,
    fontFamily: getFont("medium"),
    marginBottom: 6,
    marginLeft: 12,
  },
  messageBubble: {
    maxWidth: "100%",
    borderRadius: 18,
    overflow: "hidden",
  },
  messageContent: {
    paddingVertical: 2,
  },
  messageBubbleSelf: {
    borderBottomRightRadius: 6,
  },
  messageBubbleOther: {
    borderBottomLeftRadius: 6,
  },
  eventMessageBubble: {
    backgroundColor: "transparent",
  },
  messageText: {
    fontSize: 16,
    color: "#FFFFFF",
    lineHeight: 22,
    fontFamily: getFont("regular"),
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
  },
  messageTextSelf: {
    backgroundColor: "#008d95",
    borderBottomRightRadius: 4,
  },
  messageTextOther: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderBottomLeftRadius: 4,
  },
  eventMessageText: {
    marginTop: 4,
    paddingVertical: 8,
  },
  eventMessageLayout: {
    alignItems: "flex-end",
    maxWidth: "85%",
  },
  eventMessageLayoutOther: {
    alignItems: "flex-start",
    maxWidth: "85%",
  },
  eventAvatarContainer: {
    alignSelf: "flex-end",
    marginTop: 6,
    marginRight: 8,
  },
  eventAvatarContainerOther: {
    alignSelf: "flex-start",
    marginTop: 6,
    marginLeft: 8,
  },
  messageTime: {
    fontSize: 11,
    color: "rgba(255, 255, 255, 0.6)",
    fontFamily: getFont("regular"),
    paddingHorizontal: 14,
    paddingBottom: 8,
  },
  messageTimeSelf: {
    textAlign: "right",
  },
  messageTimeOther: {
    textAlign: "left",
  },
  // Event message styles
  eventContainer: {
    backgroundColor: "rgba(0, 141, 149, 0.1)",
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 4,
  },
  eventHeaderImage: {
    width: "100%",
    height: 120,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  eventInfo: {
    padding: 12,
  },
  eventTitle: {
    color: "#fff",
    fontSize: 16,
    fontFamily: getFont("semibold"),
    lineHeight: 20,
    marginBottom: 8,
  },
  eventBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0, 141, 149, 0.2)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: "flex-start",
  },
  eventBadgeText: {
    color: "#008d95",
    fontSize: 12,
    fontFamily: getFont("medium"),
    marginLeft: 4,
  },
  loadingMore: {
    padding: 16,
    alignItems: "center",
  },
  messageInputContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: Platform.OS === "ios" ? 20 : 45,
  },
  messageInputWrapper: {
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 8,
    minHeight: 48,
  },
  messageInput: {
    flex: 1,
    color: "#fff",
    fontSize: 16,
    fontFamily: getFont("regular"),
    maxHeight: 100,
    paddingVertical: 8,
  },
  sendButton: {
    backgroundColor: "#008d95",
    borderRadius: 20,
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  sendButtonDisabled: {
    backgroundColor: "rgba(0, 141, 149, 0.5)",
  },
});

export default CrewDetailsScreen;

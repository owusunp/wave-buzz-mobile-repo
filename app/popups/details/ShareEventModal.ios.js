import React, { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
  Dimensions,
  PanResponder,
  Animated,
  FlatList,
  TextInput,
  Share,
  Platform,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { getFont } from "../../components/FontProvider";
import { useAlert } from "../../components/alerts";
import apiService from "../../../utilities/apiService";
import { useDominantColor, createTheme } from "../../../tools/colorExtract";
import deepLinking from "../../services/deepLinking";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

export default function ShareEventModal({
  visible,
  onClose,
  eventId,
  eventTitle,
  eventDate,
  headerPhoto,
  navigation,
}) {
  const { showError, showSuccess } = useAlert();

  // OTEL Tracing - User profile state
  const [profileData, setProfileData] = useState(null);

  // Tab state
  const [activeTab, setActiveTab] = useState("friends");

  // Friends state
  const [friends, setFriends] = useState([]);
  const [filteredFriends, setFilteredFriends] = useState([]);
  const [selectedFriend, setSelectedFriend] = useState(null);
  const [fixedMessages, setFixedMessages] = useState([]);
  const [sharingStates, setSharingStates] = useState({});

  // Crews state
  const [crews, setCrews] = useState([]);
  const [filteredCrews, setFilteredCrews] = useState([]);
  const [selectedCrew, setSelectedCrew] = useState(null);
  const [crewSharingStates, setCrewSharingStates] = useState({});

  // Common state
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Extract colors from header photo for theming
  const colorData = useDominantColor(headerPhoto, 0.8, 3);
  const theme = createTheme(colorData) || { primary: "#000" };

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
          screen: "ShareEventPopup",
          event_id: eventId,
          event_title: eventTitle,
          active_tab: activeTab,
          ...attributes,
        },
      };
      await apiService.social.tracing.sendTraceBatch([trace]);
    } catch (error) {
      console.warn("Failed to send trace:", error);
    }
  };

  // Fetch user profile on component mount
  useEffect(() => {
    const fetchProfileData = async () => {
      try {
        const response = await apiService.account.getUserProfileOverview();
        setProfileData(response);
      } catch (error) {
        console.warn("Failed to fetch profile data for tracing:", error);
      }
    };
    fetchProfileData();
  }, []);

  // Function to get contrasting color for text
  const getContrastingColor = (backgroundColor) => {
    if (!backgroundColor || typeof backgroundColor !== "string") return "#fff";

    // Remove # if present
    const hex = backgroundColor.replace("#", "");

    // Convert to RGB
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);

    // Calculate luminance
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Return black for light colors, white for dark colors
    return luminance > 0.5 ? "#000" : "#fff";
  };

  // Animation for smooth entrance and swipe to close
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  // Pan responder for swipe to close only (no upward movement)
  const panResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (evt, gestureState) => {
      // Only respond to significant vertical swipes
      return Math.abs(gestureState.dy) > 5 && Math.abs(gestureState.dx) < 100;
    },
    onPanResponderGrant: () => {
      sendTrace(
        "interaction",
        "Share Event Swipe Start",
        "ShareEventPopup",
        "ShareEventPopup",
        {
          gesture_type: "pan_start",
        },
        profileData,
      );
    },
    onPanResponderMove: (evt, gestureState) => {
      const { dy } = gestureState;

      // Only allow downward swipes (positive dy)
      if (dy > 0) {
        translateY.setValue(dy);
        const progress = Math.min(dy / 300, 1);
        opacity.setValue(1 - progress * 0.3);
      }
    },
    onPanResponderRelease: (evt, gestureState) => {
      const { dy, vy } = gestureState;

      if (dy > 0) {
        // Downward swipe - close if significant enough
        if (dy > 150 || vy > 1.5) {
          sendTrace(
            "interaction",
            "Share Event Swipe Dismiss",
            "ShareEventPopup",
            "EventDetails",
            {
              gesture_type: "swipe_down",
              swipe_distance: dy,
              swipe_velocity: vy,
              dismiss_triggered: true,
            },
            profileData,
          );
          // Close popup
          Animated.parallel([
            Animated.timing(translateY, {
              toValue: SCREEN_HEIGHT,
              duration: 300,
              useNativeDriver: true,
            }),
            Animated.timing(opacity, {
              toValue: 0,
              duration: 300,
              useNativeDriver: true,
            }),
          ]).start(() => {
            onClose();
          });
        } else {
          sendTrace(
            "interaction",
            "Share Event Swipe Cancel",
            "ShareEventPopup",
            "ShareEventPopup",
            {
              gesture_type: "swipe_down",
              swipe_distance: dy,
              swipe_velocity: vy,
              dismiss_triggered: false,
            },
            profileData,
          );
          // Reset to default position
          Animated.parallel([
            Animated.spring(translateY, {
              toValue: 0,
              useNativeDriver: true,
              tension: 100,
              friction: 8,
            }),
            Animated.spring(opacity, {
              toValue: 1,
              useNativeDriver: true,
            }),
          ]).start();
        }
      } else {
        sendTrace(
          "interaction",
          "Share Event Swipe Cancel",
          "ShareEventPopup",
          "ShareEventPopup",
          {
            gesture_type: "swipe_up",
            swipe_distance: Math.abs(dy),
            swipe_velocity: Math.abs(vy),
            dismiss_triggered: false,
          },
          profileData,
        );
        // Upward swipe - just reset to default position
        Animated.parallel([
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
            tension: 100,
            friction: 8,
          }),
          Animated.spring(opacity, {
            toValue: 1,
            useNativeDriver: true,
          }),
        ]).start();
      }
    },
    onPanResponderTerminate: () => {
      sendTrace(
        "interaction",
        "Share Event Swipe Terminate",
        "ShareEventPopup",
        "ShareEventPopup",
        {
          gesture_type: "pan_terminate",
        },
        profileData,
      );
    },
  });

  // Fetch data when popup becomes visible
  useEffect(() => {
    if (visible) {
      sendTrace(
        "navigation",
        "ShareEventPopup Open",
        "EventDetails",
        "ShareEventPopup",
        {
          modal_open: true,
        },
        profileData,
      );
      fetchFriends();
      fetchFixedMessages();
      fetchCrews();
    }
  }, [visible]);

  // Smooth entrance animation when popup opens
  useEffect(() => {
    if (visible) {
      // Reset to starting position (already at bottom)
      translateY.setValue(0);
      opacity.setValue(0);

      // Animate in smoothly with just opacity
      Animated.spring(opacity, {
        toValue: 1,
        useNativeDriver: true,
        tension: 80,
        friction: 8,
      }).start();
    }
  }, [visible]);

  // Filter friends and crews based on search query
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredFriends(friends);
      setFilteredCrews(crews);
    } else {
      const query = searchQuery.toLowerCase().trim();

      // Filter friends
      const filteredFriendsList = friends.filter((friend) => {
        const firstName = (friend.first_name || "").toLowerCase();
        const lastName = (friend.last_name || "").toLowerCase();
        const username = (friend.username || "").toLowerCase();
        const fullName = `${firstName} ${lastName}`.trim();

        return (
          firstName.includes(query) ||
          lastName.includes(query) ||
          username.includes(query) ||
          fullName.includes(query)
        );
      });

      // Filter crews
      const filteredCrewsList = crews.filter((crew) => {
        const crewName = (crew.name || "").toLowerCase();
        const crewDescription = (crew.description || "").toLowerCase();

        return crewName.includes(query) || crewDescription.includes(query);
      });

      setFilteredFriends(filteredFriendsList);
      setFilteredCrews(filteredCrewsList);
    }
  }, [searchQuery, friends, crews]);

  const fetchFriends = async () => {
    const startTime = Date.now();
    sendTrace(
      "performance",
      "Fetch Friends Start",
      "ShareEventPopup",
      "ShareEventPopup",
      {
        loading_start: true,
        data_type: "friends",
      },
      profileData,
    );

    try {
      setLoading(true);
      setError(null);
      console.log("🔍 Fetching friends for share popup");
      const response = await apiService.social.getFriends();
      const friendsList = response.friends || [];
      console.log("✅ Friends loaded:", friendsList.length);
      setFriends(friendsList);
      setFilteredFriends(friendsList);

      const latency = Date.now() - startTime;
      sendTrace(
        "performance",
        "Fetch Friends Success",
        "ShareEventPopup",
        "ShareEventPopup",
        {
          loading_success: true,
          latency_ms: latency,
          friends_count: friendsList.length,
          data_type: "friends",
        },
        profileData,
      );
    } catch (err) {
      console.error("Error fetching friends:", err);
      const errorMessage =
        err.response?.data?.detail || err.message || "Failed to load friends";
      setError(String(errorMessage));
      showError(String(errorMessage));

      const latency = Date.now() - startTime;
      sendTrace(
        "error",
        "Fetch Friends Failed",
        "ShareEventPopup",
        "ShareEventPopup",
        {
          loading_failed: true,
          latency_ms: latency,
          error_message: errorMessage,
          error_code: err.response?.status,
          data_type: "friends",
        },
        profileData,
      );
    } finally {
      setLoading(false);
    }
  };

  const fetchFixedMessages = async () => {
    try {
      console.log("🔍 Fetching fixed messages for share popup");
      const response = await apiService.social.messages.getFixedMessages();
      console.log("✅ Fixed messages loaded:", response?.length || 0);
      setFixedMessages(response || []);

      sendTrace(
        "performance",
        "Fetch Fixed Messages Success",
        "ShareEventPopup",
        "ShareEventPopup",
        {
          loading_success: true,
          messages_count: response?.length || 0,
          data_type: "fixed_messages",
        },
        profileData,
      );
    } catch (err) {
      console.error("Error fetching fixed messages:", err);
      sendTrace(
        "error",
        "Fetch Fixed Messages Failed",
        "ShareEventPopup",
        "ShareEventPopup",
        {
          loading_failed: true,
          error_message: err.message,
          error_code: err.response?.status,
          data_type: "fixed_messages",
        },
        profileData,
      );
    }
  };

  const fetchCrews = async () => {
    const startTime = Date.now();
    sendTrace(
      "performance",
      "Fetch Crews Start",
      "ShareEventPopup",
      "ShareEventPopup",
      {
        loading_start: true,
        data_type: "crews",
      },
      profileData,
    );

    try {
      setLoading(true);
      setError(null);
      console.log("🔍 Fetching crews for share popup");
      const response = await apiService.social.getAllUserCrews();
      const crewsList = response.crews || [];
      console.log("✅ Crews loaded:", crewsList.length);
      setCrews(crewsList);
      setFilteredCrews(crewsList);

      const latency = Date.now() - startTime;
      sendTrace(
        "performance",
        "Fetch Crews Success",
        "ShareEventPopup",
        "ShareEventPopup",
        {
          loading_success: true,
          latency_ms: latency,
          crews_count: crewsList.length,
          data_type: "crews",
        },
        profileData,
      );
    } catch (err) {
      console.error("Error fetching crews:", err);
      const errorMessage =
        err.response?.data?.detail || err.message || "Failed to load crews";
      setError(String(errorMessage));
      showError(String(errorMessage));

      const latency = Date.now() - startTime;
      sendTrace(
        "error",
        "Fetch Crews Failed",
        "ShareEventPopup",
        "ShareEventPopup",
        {
          loading_failed: true,
          latency_ms: latency,
          error_message: errorMessage,
          error_code: err.response?.status,
          data_type: "crews",
        },
        profileData,
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    sendTrace(
      "interaction",
      "Share Event Close",
      "ShareEventPopup",
      "EventDetails",
      {
        interaction_type: "close_button",
        friends_count: friends.length,
        crews_count: crews.length,
        has_selection: !!(selectedFriend || selectedCrew),
      },
      profileData,
    );

    // Clear search and selections when closing
    setSearchQuery("");
    setSelectedFriend(null);
    setSelectedCrew(null);
    // Smooth exit animation
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: SCREEN_HEIGHT,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onClose();
    });
  };

  const handleFriendSelect = (friend) => {
    sendTrace(
      "interaction",
      "Friend Select",
      "ShareEventPopup",
      "ShareEventPopup",
      {
        interaction_type: "friend_select",
        target_username: friend.username,
        friends_count: filteredFriends.length,
        has_search: searchQuery.trim().length > 0,
      },
      profileData,
    );
    setSelectedFriend(friend);
  };

  const handleCrewSelect = (crew) => {
    sendTrace(
      "interaction",
      "Crew Select",
      "ShareEventPopup",
      "ShareEventPopup",
      {
        interaction_type: "crew_select",
        crew_id: crew.crewId,
        crew_name: crew.name,
        crew_member_count: crew.member_count,
        crews_count: filteredCrews.length,
        has_search: searchQuery.trim().length > 0,
      },
      profileData,
    );
    setSelectedCrew(crew);
  };

  const handleMessageSelect = async (message) => {
    if (!selectedFriend) return;

    sendTrace(
      "interaction",
      "Share With Friend Start",
      "ShareEventPopup",
      "ShareEventPopup",
      {
        interaction_type: "share_with_friend",
        target_username: selectedFriend.username,
        message_id: message.id,
        message_text: message.text,
      },
      profileData,
    );

    console.log(
      "🔧 Auto-sharing event with friend:",
      selectedFriend.username,
      "using message:",
      message.id,
    );

    // Set sharing state
    setSharingStates((prev) => ({
      ...prev,
      [selectedFriend.username]: true,
    }));

    try {
      // Send a fixed message to the friend about the event
      const payload = {
        receiver_username: selectedFriend.username,
        fixed_message_id: message.id,
        event_id: eventId,
      };

      console.log("📤 Sending message payload:", payload);

      await apiService.social.messages.sendMessage(payload);

      console.log("✅ Message sent successfully");

      sendTrace(
        "interaction",
        "Share With Friend Success",
        "ShareEventPopup",
        "MessagesScreen",
        {
          interaction_type: "share_success",
          target_username: selectedFriend.username,
          message_id: message.id,
          navigation_trigger: "auto_switch_to_messages",
        },
        profileData,
      );

      showSuccess("Success", `Shared with ${selectedFriend.first_name}!`);

      // Close the popup first, then switch tabs after a short delay
      onClose();
      setTimeout(() => {
        if (navigation) {
          navigation.switchToTab("social");
          navigation.setSocialTabs("inbox", "Messages");
          // Optionally, trigger a background refresh here if needed
        }
      }, 350);
    } catch (err) {
      console.error("Error sharing with friend:", err);
      const errorMessage =
        err.response?.data?.detail || err.message || "Failed to share event";

      sendTrace(
        "error",
        "Share With Friend Failed",
        "ShareEventPopup",
        "ShareEventPopup",
        {
          interaction_type: "share_error",
          target_username: selectedFriend.username,
          message_id: message.id,
          error_message: errorMessage,
          error_code: err.response?.status,
        },
        profileData,
      );

      showError("Error", String(errorMessage));
    } finally {
      // Clear sharing state
      setSharingStates((prev) => ({
        ...prev,
        [selectedFriend.username]: false,
      }));
    }
  };

  const handleCrewShare = async (crew) => {
    if (!crew) return;

    sendTrace(
      "interaction",
      "Share With Crew Start",
      "ShareEventPopup",
      "ShareEventPopup",
      {
        interaction_type: "share_with_crew",
        crew_id: crew.crewId,
        crew_name: crew.name,
        crew_member_count: crew.member_count,
      },
      profileData,
    );

    console.log(
      "🔧 Sharing event with crew:",
      crew.name,
      "using crewId:",
      crew.crewId,
    );

    // Set sharing state
    setCrewSharingStates((prev) => ({
      ...prev,
      [crew.crewId]: true,
    }));

    try {
      await apiService.social.crew.shareEventToCrew(crew.crewId, eventId);

      console.log("✅ Event shared to crew successfully");

      sendTrace(
        "interaction",
        "Share With Crew Success",
        "ShareEventPopup",
        "CrewDetails",
        {
          interaction_type: "share_success",
          crew_id: crew.crewId,
          crew_name: crew.name,
          navigation_trigger: "auto_navigate_to_crew",
        },
        profileData,
      );

      showSuccess("Success", `Shared with ${crew.name}!`);

      // Close the popup first, then navigate to crew details after a short delay
      onClose();
      setTimeout(() => {
        if (navigation) {
          navigation.navigate("CrewDetails", {
            crewId: crew.crewId,
            initialTab: "conversation", // Start on conversation tab to see the shared event
          });
        }
      }, 350);
    } catch (err) {
      console.error("Error sharing with crew:", err);
      const errorMessage =
        err.response?.data?.detail ||
        err.message ||
        "Failed to share event with crew";

      sendTrace(
        "error",
        "Share With Crew Failed",
        "ShareEventPopup",
        "ShareEventPopup",
        {
          interaction_type: "share_error",
          crew_id: crew.crewId,
          crew_name: crew.name,
          error_message: errorMessage,
          error_code: err.response?.status,
        },
        profileData,
      );

      showError("Error", String(errorMessage));
    } finally {
      // Clear sharing state
      setCrewSharingStates((prev) => ({
        ...prev,
        [crew.crewId]: false,
      }));
    }
  };

  const handleTabChange = (tab) => {
    sendTrace(
      "interaction",
      "Share Tab Switch",
      "ShareEventPopup",
      "ShareEventPopup",
      {
        interaction_type: "tab_switch",
        from_tab: activeTab,
        to_tab: tab,
        friends_count: friends.length,
        crews_count: crews.length,
      },
      profileData,
    );

    setActiveTab(tab);
    // Clear selections when switching tabs
    setSelectedFriend(null);
    setSelectedCrew(null);
    setSearchQuery("");
  };

  const handleSearchChange = (text) => {
    sendTrace(
      "interaction",
      "Share Search Input",
      "ShareEventPopup",
      "ShareEventPopup",
      {
        interaction_type: "search_input",
        search_length: text.length,
        search_tab: activeTab,
        has_value: text.trim().length > 0,
      },
      profileData,
    );
    setSearchQuery(text);
  };

  const clearSearch = () => {
    sendTrace(
      "interaction",
      "Share Search Clear",
      "ShareEventPopup",
      "ShareEventPopup",
      {
        interaction_type: "search_clear",
        search_tab: activeTab,
        previous_search_length: searchQuery.length,
      },
      profileData,
    );
    setSearchQuery("");
  };

  const handleExternalShare = async () => {
    sendTrace(
      "interaction",
      "External Share Start",
      "ShareEventPopup",
      "ShareEventPopup",
      {
        interaction_type: "external_share",
        share_method: "native_share",
      },
      profileData,
    );

    try {
      const deepLinkURL = deepLinking.generateEventURL(eventId, eventTitle);

      // Format the event date if available
      const formatEventDate = (dateString) => {
        if (!dateString) return "";
        const date = new Date(dateString);
        return date.toLocaleDateString("en-US", {
          weekday: "short",
          month: "long",
          day: "numeric",
        });
      };

      const formattedDate = formatEventDate(eventDate);

      // Create share content with image
      const shareContent = {
        title: eventTitle || "Check out this event!",
        message: `${eventTitle || "Amazing event"}${formattedDate ? ` | ${formattedDate}` : ""} | `,
        url: deepLinkURL,
      };

      // Note: The native share sheet will handle image preview through the deep link URL
      // The linked page (https://wave.buzz/event/{eventId}) should have proper Open Graph metadata
      if (headerPhoto) {
        console.log(
          "🖼️ Header image available for share preview:",
          headerPhoto,
        );
      }

      const result = await Share.share(shareContent);

      if (result.action === Share.sharedAction) {
        console.log("✅ Content shared successfully");
        sendTrace(
          "interaction",
          "External Share Success",
          "ShareEventPopup",
          "ShareEventPopup",
          {
            interaction_type: "external_share_success",
            share_method: "native_share",
            share_result: result.action,
            deep_link_url: deepLinkURL,
            has_image: !!headerPhoto,
            image_url: headerPhoto || null,
          },
          profileData,
        );
      }
    } catch (error) {
      console.error("❌ Error sharing content:", error);
      showError("Error", "Failed to share event");
      sendTrace(
        "error",
        "External Share Failed",
        "ShareEventPopup",
        "ShareEventPopup",
        {
          interaction_type: "external_share_error",
          share_method: "native_share",
          error_message: error.message,
          has_image: !!headerPhoto,
        },
        profileData,
      );
    }
  };

  const renderFriendItem = ({ item: friend, index }) => {
    const isSelected = selectedFriend?.username === friend.username;
    const isLastFriend = index === filteredFriends.length - 1;

    return (
      <TouchableOpacity
        style={[
          styles.friendContainer,
          !isLastFriend && styles.friendContainerWithBorder,
          isSelected && styles.friendContainerSelected,
        ]}
        onPress={() => handleFriendSelect(friend)}
        activeOpacity={0.7}
      >
        {/* Friend Info */}
        <View style={styles.friendInfo}>
          <View style={styles.avatarContainer}>
            {friend.profile_photo ? (
              <Image
                source={{ uri: friend.profile_photo }}
                style={styles.avatar}
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={20} color="#666" />
              </View>
            )}
          </View>
          <View style={styles.friendDetails}>
            <Text
              style={[
                styles.friendName,
                { color: getContrastingColor(theme.primary) },
              ]}
            >
              {friend.first_name || ""} {friend.last_name || ""}
            </Text>
            <Text
              style={[
                styles.friendUsername,
                {
                  color: getContrastingColor(theme.primary) + "60",
                },
              ]}
            >
              @{friend.username || ""}
            </Text>
          </View>
        </View>

        {/* Selection Indicator */}
        {isSelected && (
          <Ionicons
            name="checkmark-circle"
            size={24}
            color={getContrastingColor(theme.primary)}
          />
        )}
      </TouchableOpacity>
    );
  };

  const renderCrewItem = ({ item: crew, index }) => {
    const isSelected = selectedCrew?.crewId === crew.crewId;
    const isLastCrew = index === filteredCrews.length - 1;
    const isSharing = crewSharingStates[crew.crewId];

    return (
      <TouchableOpacity
        style={[
          styles.friendContainer,
          !isLastCrew && styles.friendContainerWithBorder,
          isSelected && styles.friendContainerSelected,
        ]}
        onPress={() => handleCrewSelect(crew)}
        activeOpacity={0.7}
      >
        {/* Crew Info */}
        <View style={styles.friendInfo}>
          <View style={styles.avatarContainer}>
            {crew.profile_photo ? (
              <Image
                source={{ uri: crew.profile_photo }}
                style={styles.avatar}
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="people" size={20} color="#666" />
              </View>
            )}
          </View>
          <View style={styles.friendDetails}>
            <Text
              style={[
                styles.friendName,
                { color: getContrastingColor(theme.primary) },
              ]}
            >
              {crew.name || ""}
            </Text>
            <Text
              style={[
                styles.friendUsername,
                {
                  color: getContrastingColor(theme.primary) + "60",
                },
              ]}
            >
              {crew.member_count || 0} members
            </Text>
          </View>
        </View>

        {/* Share button or selection indicator */}
        {isSelected ? (
          <TouchableOpacity
            style={[
              styles.shareButton,
              isSharing && styles.shareButtonDisabled,
            ]}
            onPress={() => handleCrewShare(crew)}
            disabled={isSharing}
            activeOpacity={isSharing ? 1 : 0.7}
          >
            {isSharing ? (
              <ActivityIndicator
                size="small"
                color={getContrastingColor(theme.primary)}
              />
            ) : (
              <Text
                style={[
                  styles.shareButtonText,
                  {
                    color: getContrastingColor(theme.primary),
                  },
                ]}
              >
                Share
              </Text>
            )}
          </TouchableOpacity>
        ) : (
          <Ionicons
            name="chevron-forward"
            size={20}
            color={getContrastingColor(theme.primary) + "40"}
          />
        )}
      </TouchableOpacity>
    );
  };

  const renderTabs = () => (
    <View style={styles.tabsContainer}>
      <TouchableOpacity
        style={[
          styles.tabButton,
          activeTab === "friends" && styles.tabButtonActive,
        ]}
        onPress={() => handleTabChange("friends")}
      >
        <Text
          style={[
            styles.tabButtonText,
            { color: getContrastingColor(theme.primary) },
            activeTab === "friends" && styles.tabButtonTextActive,
          ]}
        >
          Friends
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[
          styles.tabButton,
          activeTab === "crews" && styles.tabButtonActive,
        ]}
        onPress={() => handleTabChange("crews")}
      >
        <Text
          style={[
            styles.tabButtonText,
            { color: getContrastingColor(theme.primary) },
            activeTab === "crews" && styles.tabButtonTextActive,
          ]}
        >
          Crews
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderSearchBar = () => (
    <View style={styles.searchContainer}>
      <View style={styles.searchInputContainer}>
        <Ionicons
          name="search"
          size={20}
          color={getContrastingColor(theme.primary)}
          style={styles.searchIcon}
        />
        <TextInput
          style={[
            styles.searchInput,
            { color: getContrastingColor(theme.primary) },
          ]}
          placeholder={
            activeTab === "friends" ? "Search friends..." : "Search crews..."
          }
          placeholderTextColor={getContrastingColor(theme.primary)}
          value={searchQuery}
          onChangeText={handleSearchChange}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity style={styles.clearButton} onPress={clearSearch}>
            <Ionicons
              name="close-circle"
              size={20}
              color={getContrastingColor(theme.primary)}
            />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderCrewContent = () => {
    if (crews.length > 0) {
      return (
        <>
          {/* Search Bar */}
          {renderSearchBar()}

          {/* Crews List */}
          <View style={styles.friendsSection}>
            <FlatList
              data={filteredCrews}
              renderItem={renderCrewItem}
              keyExtractor={(item) => item.crewId.toString()}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
              style={styles.flatList}
              bounces={false}
              overScrollMode="never"
            />
          </View>
        </>
      );
    } else {
      return (
        <View style={styles.emptyContainer}>
          <Ionicons
            name="people-outline"
            size={64}
            color={getContrastingColor(theme.primary) + "40"}
          />
          <Text
            style={[
              styles.emptyText,
              {
                color: getContrastingColor(theme.primary) + "80",
              },
            ]}
          >
            No crews to share with
          </Text>
          <Text
            style={[
              styles.emptySubtext,
              {
                color: getContrastingColor(theme.primary) + "60",
              },
            ]}
          >
            Join or create a crew to share events with them!
          </Text>
        </View>
      );
    }
  };

  const renderFriendsContent = () => {
    if (friends.length > 0) {
      return (
        <>
          {/* Search Bar */}
          {renderSearchBar()}

          {/* Friends List */}
          <View style={styles.friendsSection}>
            <FlatList
              data={filteredFriends}
              renderItem={renderFriendItem}
              keyExtractor={(item) => item.username}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
              style={styles.flatList}
              bounces={false}
              overScrollMode="never"
            />
          </View>

          {/* Fixed Messages Section */}
          {selectedFriend && (
            <View style={styles.messagesSection}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.messagesScrollContent}
              >
                {fixedMessages.map((message) => (
                  <TouchableOpacity
                    key={message.id}
                    style={[
                      styles.messageButton,
                      sharingStates[selectedFriend.username] &&
                        styles.messageButtonLoading,
                    ]}
                    onPress={() => handleMessageSelect(message)}
                    disabled={sharingStates[selectedFriend.username]}
                    activeOpacity={
                      sharingStates[selectedFriend.username] ? 1 : 0.7
                    }
                  >
                    <Text
                      style={[
                        styles.messageButtonText,
                        {
                          color: getContrastingColor(theme.primary),
                        },
                      ]}
                      numberOfLines={2}
                    >
                      {message.text}
                    </Text>
                    {sharingStates[selectedFriend.username] && (
                      <ActivityIndicator
                        size="small"
                        color={getContrastingColor(theme.primary)}
                        style={styles.messageButtonLoadingIndicator}
                      />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </>
      );
    } else {
      return (
        <View style={styles.emptyContainer}>
          <Ionicons
            name="people-outline"
            size={64}
            color={getContrastingColor(theme.primary) + "40"}
          />
          <Text
            style={[
              styles.emptyText,
              {
                color: getContrastingColor(theme.primary) + "80",
              },
            ]}
          >
            No friends to share with
          </Text>
          <Text
            style={[
              styles.emptySubtext,
              {
                color: getContrastingColor(theme.primary) + "60",
              },
            ]}
          >
            Add some friends to share events with them!
          </Text>
        </View>
      );
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="none"
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.modalContainer,
            {
              backgroundColor: theme.primary,
              transform: [{ translateY }, { scale: 1 }], // Removed scale transform
              opacity,
            },
          ]}
          {...panResponder.panHandlers}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerContent}>
              <View style={styles.headerLeft}>
                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={handleClose}
                >
                  <Ionicons
                    name="close"
                    size={24}
                    color={getContrastingColor(theme.primary)}
                  />
                </TouchableOpacity>
                <Text
                  style={[
                    styles.headerTitle,
                    {
                      color: getContrastingColor(theme.primary),
                    },
                  ]}
                >
                  Share Event
                </Text>
              </View>
              <View style={styles.headerRight}>
                <TouchableOpacity
                  style={styles.externalShareButton}
                  onPress={handleExternalShare}
                >
                  <Ionicons
                    name="share-outline"
                    size={24}
                    color={getContrastingColor(theme.primary)}
                  />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Tabs */}
          {renderTabs()}

          {/* Content */}
          <View style={styles.content}>
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator
                  size="large"
                  color={getContrastingColor(theme.primary)}
                />
                <Text
                  style={[
                    styles.loadingText,
                    {
                      color: getContrastingColor(theme.primary),
                    },
                  ]}
                >
                  Loading {activeTab}...
                </Text>
              </View>
            ) : error ? (
              <View style={styles.errorContainer}>
                <Ionicons
                  name="alert-circle"
                  size={48}
                  color={getContrastingColor(theme.primary)}
                />
                <Text
                  style={[
                    styles.errorText,
                    {
                      color: getContrastingColor(theme.primary),
                    },
                  ]}
                >
                  {error}
                </Text>
                <TouchableOpacity
                  style={styles.retryButton}
                  onPress={activeTab === "friends" ? fetchFriends : fetchCrews}
                >
                  <Text
                    style={[
                      styles.retryButtonText,
                      {
                        color: getContrastingColor(theme.primary),
                      },
                    ]}
                  >
                    Try Again
                  </Text>
                </TouchableOpacity>
              </View>
            ) : activeTab === "friends" ? (
              renderFriendsContent()
            ) : (
              renderCrewContent()
            )}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    height: SCREEN_HEIGHT * 0.8,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
    overflow: "hidden",
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 15,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  closeButton: {
    padding: 8,
    marginRight: 12,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 100,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  content: {
    flex: 1,
    paddingHorizontal: 0,
    overflow: "hidden",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    fontFamily: getFont("regular"),
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  errorText: {
    marginTop: 16,
    fontSize: 16,
    textAlign: "center",
    fontFamily: getFont("regular"),
  },
  retryButton: {
    marginTop: 20,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 100,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  retryButtonText: {
    fontSize: 16,
    fontFamily: getFont("medium"),
  },
  flatList: {
    flex: 1,
  },
  scrollContent: {
    paddingVertical: 20,
    paddingBottom: 40,
    paddingHorizontal: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  emptyText: {
    marginTop: 16,
    fontSize: 18,
    fontFamily: getFont("medium"),
    textAlign: "center",
  },
  emptySubtext: {
    marginTop: 8,
    fontSize: 14,
    fontFamily: getFont("regular"),
    textAlign: "center",
    lineHeight: 20,
  },
  // Friend item styles
  friendContainer: {
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  friendContainerWithBorder: {
    borderBottomWidth: 0,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
  },
  friendContainerSelected: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 20,
  },
  friendInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  avatarContainer: {
    marginRight: 12,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  avatarPlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  friendDetails: {
    flex: 1,
  },
  friendName: {
    fontSize: 16,
    fontWeight: "600",
    fontFamily: getFont("semibold"),
  },
  friendUsername: {
    fontSize: 14,
    fontFamily: getFont("regular"),
  },
  shareButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    minWidth: 60,
    alignItems: "center",
    justifyContent: "center",
  },
  shareButtonDisabled: {
    opacity: 0.5,
  },
  shareButtonText: {
    fontSize: 12,
    fontFamily: getFont("medium"),
    textAlign: "center",
  },
  friendsSection: {
    flex: 1,
    marginBottom: 20,
  },
  messagesSection: {
    marginBottom: 30,
  },
  messagesScrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  messageButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginRight: 12,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    minWidth: 120,
    maxWidth: 200,
  },
  messageButtonLoading: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderColor: "rgba(255, 255, 255, 0.4)",
  },
  messageButtonLoadingIndicator: {
    position: "absolute",
    right: 10,
    top: 10,
  },
  messageButtonText: {
    fontSize: 14,
    fontFamily: getFont("medium"),
    textAlign: "center",
  },
  searchContainer: {
    marginBottom: 15,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  searchInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    borderRadius: 30,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0)",
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 16,
    paddingVertical: 8,
    fontFamily: getFont("regular"),
  },
  clearButton: {
    marginLeft: 8,
    padding: 4,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
  },
  externalShareButton: {
    padding: 8,
    marginRight: 8,
  },
  // Tab styles
  tabsContainer: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingBottom: 15,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 4,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  tabButtonActive: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  tabButtonText: {
    fontSize: 16,
    fontFamily: getFont("medium"),
    opacity: 0.7,
  },
  tabButtonTextActive: {
    fontFamily: getFont("bold"),
    opacity: 1,
  },
});


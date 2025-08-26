import React, { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  Image,
  ActivityIndicator,
  Dimensions,
  PanResponder,
  Animated,
  FlatList,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { getFont } from "../../components/FontProvider";
import { useAlert } from "../../components/alerts";
import apiService from "../../../utilities/apiService";
import { useDominantColor, createTheme } from "../../../tools/colorExtract";
import ProfilePopup from "../profile/profile";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

export default function SurfPostsPopup({
  visible,
  onClose,
  eventId,
  eventTitle,
  headerPhoto,
  navigation,
}) {
  const insets = useSafeAreaInsets();
  const { showError } = useAlert();

  // OTEL Tracing - User profile state
  const [profileData, setProfileData] = useState(null);

  const [surfPosts, setSurfPosts] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showProfilePopup, setShowProfilePopup] = useState(false);
  const [selectedProfileUsername, setSelectedProfileUsername] = useState("");

  // Extract colors from header photo for theming
  const colorData = useDominantColor(headerPhoto, 0.8, 3);
  const theme = createTheme(colorData);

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
          screen: "SurfPostsPopup",
          event_id: eventId,
          event_title: eventTitle,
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
    if (!backgroundColor) return "#fff";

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

  // Animation for swipe to close/expand
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const scrollViewRef = useRef(null);

  // Define the limits for modal movement
  const MODAL_MIN_HEIGHT = SCREEN_HEIGHT * 0.3; // Minimum collapsed height
  const MODAL_MAX_HEIGHT = SCREEN_HEIGHT * 0.9; // Maximum expanded height
  const MODAL_DEFAULT_HEIGHT = SCREEN_HEIGHT * 0.8; // Default height

  // Calculate movement limits based on default position
  const MAX_UPWARD_MOVEMENT =
    ((MODAL_MAX_HEIGHT - MODAL_DEFAULT_HEIGHT) / SCREEN_HEIGHT) * SCREEN_HEIGHT;
  const MAX_DOWNWARD_MOVEMENT = SCREEN_HEIGHT;

  // Pan responder for swipe to close/expand
  const panResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (evt, gestureState) => {
      // Only respond to significant vertical swipes
      return Math.abs(gestureState.dy) > 5 && Math.abs(gestureState.dx) < 100;
    },
    onPanResponderGrant: () => {
      sendTrace(
        "interaction",
        "Surf Posts Swipe Start",
        "SurfPostsPopup",
        "SurfPostsPopup",
        {
          gesture_type: "pan_start",
        },
        profileData,
      );
    },
    onPanResponderMove: (evt, gestureState) => {
      const { dy } = gestureState;

      if (dy > 0) {
        // Downward swipe - allow full movement for closing
        translateY.setValue(dy);
        const progress = Math.min(dy / 300, 1);
        opacity.setValue(1 - progress * 0.5);
      } else {
        // Upward swipe - limit movement to prevent going too high
        const limitedDy = Math.max(dy, -MAX_UPWARD_MOVEMENT);
        translateY.setValue(limitedDy);

        // Slightly fade in when expanding upward
        const progress = Math.abs(limitedDy) / MAX_UPWARD_MOVEMENT;
        opacity.setValue(1 + progress * 0.1);
      }
    },
    onPanResponderRelease: (evt, gestureState) => {
      const { dy, vy } = gestureState;

      if (dy > 0) {
        // Downward swipe
        if (dy > 150 || vy > 1.5) {
          // Close popup if swipe is significant enough
          sendTrace(
            "interaction",
            "Surf Posts Swipe Dismiss",
            "SurfPostsPopup",
            "EventDetails",
            {
              gesture_type: "swipe_down",
              swipe_distance: dy,
              swipe_velocity: vy,
              dismiss_triggered: true,
            },
            profileData,
          );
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
          // Reset to default position
          sendTrace(
            "interaction",
            "Surf Posts Swipe Cancel",
            "SurfPostsPopup",
            "SurfPostsPopup",
            {
              gesture_type: "swipe_down",
              swipe_distance: dy,
              swipe_velocity: vy,
              dismiss_triggered: false,
            },
            profileData,
          );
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
        // Upward swipe
        if (Math.abs(dy) > 100 || Math.abs(vy) > 1.5) {
          // Expand to maximum height
          sendTrace(
            "interaction",
            "Surf Posts Swipe Expand",
            "SurfPostsPopup",
            "SurfPostsPopup",
            {
              gesture_type: "swipe_up",
              swipe_distance: Math.abs(dy),
              swipe_velocity: Math.abs(vy),
              expand_triggered: true,
            },
            profileData,
          );
          Animated.parallel([
            Animated.spring(translateY, {
              toValue: -MAX_UPWARD_MOVEMENT,
              useNativeDriver: true,
              tension: 100,
              friction: 8,
            }),
            Animated.spring(opacity, {
              toValue: 1,
              useNativeDriver: true,
            }),
          ]).start();
        } else {
          // Reset to default position
          sendTrace(
            "interaction",
            "Surf Posts Swipe Cancel",
            "SurfPostsPopup",
            "SurfPostsPopup",
            {
              gesture_type: "swipe_up",
              swipe_distance: Math.abs(dy),
              swipe_velocity: Math.abs(vy),
              expand_triggered: false,
            },
            profileData,
          );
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
      }
    },
    onPanResponderTerminate: () => {
      sendTrace(
        "interaction",
        "Surf Posts Swipe Terminate",
        "SurfPostsPopup",
        "SurfPostsPopup",
        {
          gesture_type: "pan_terminate",
        },
        profileData,
      );
    },
  });

  // Fetch surf posts when popup becomes visible
  useEffect(() => {
    if (visible && eventId) {
      sendTrace(
        "navigation",
        "SurfPostsPopup Open",
        "EventDetails",
        "SurfPostsPopup",
        {
          modal_open: true,
        },
        profileData,
      );
      fetchSurfPosts();
    }
  }, [visible, eventId]);

  // Reset animation values when popup opens
  useEffect(() => {
    if (visible) {
      translateY.setValue(0);
      opacity.setValue(1);
    }
  }, [visible]);

  const fetchSurfPosts = async () => {
    const startTime = Date.now();
    sendTrace(
      "performance",
      "Fetch Surf Posts Start",
      "SurfPostsPopup",
      "SurfPostsPopup",
      {
        loading_start: true,
      },
      profileData,
    );

    try {
      setLoading(true);
      setError(null);
      const response =
        await apiService.social.surf.getSurfPostForEvent(eventId);
      console.log("Surf posts response:", response);
      setSurfPosts(response);

      const latency = Date.now() - startTime;
      sendTrace(
        "performance",
        "Fetch Surf Posts Success",
        "SurfPostsPopup",
        "SurfPostsPopup",
        {
          loading_success: true,
          latency_ms: latency,
          posts_count: response?.surf_posts?.length || 0,
          has_posts: response?.surf_posts?.length > 0,
        },
        profileData,
      );
    } catch (err) {
      console.error("Error fetching surf posts:", err);
      const errorMessage =
        err.response?.data?.detail || "Failed to load surf posts";
      setError(errorMessage);
      showError(errorMessage);

      const latency = Date.now() - startTime;
      sendTrace(
        "error",
        "Fetch Surf Posts Failed",
        "SurfPostsPopup",
        "SurfPostsPopup",
        {
          loading_failed: true,
          latency_ms: latency,
          error_message: errorMessage,
          error_code: err.response?.status,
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
      "Surf Posts Close",
      "SurfPostsPopup",
      "EventDetails",
      {
        interaction_type: "close_button",
        posts_viewed: surfPosts?.surf_posts?.length || 0,
      },
      profileData,
    );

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

  const handleMinimize = () => {
    sendTrace(
      "interaction",
      "Surf Posts Minimize",
      "SurfPostsPopup",
      "SurfPostsPopup",
      {
        interaction_type: "minimize",
      },
      profileData,
    );

    Animated.spring(translateY, {
      toValue: 0,
      useNativeDriver: true,
      tension: 100,
      friction: 8,
    }).start();
  };

  const handleUserPress = (username) => {
    sendTrace(
      "interaction",
      "Surf Post User Press",
      "SurfPostsPopup",
      "ProfilePopup",
      {
        interaction_type: "user_profile_click",
        target_username: username,
        posts_count: surfPosts?.surf_posts?.length || 0,
      },
      profileData,
    );

    setSelectedProfileUsername(username);
    setShowProfilePopup(true);
  };

  const handleCloseProfilePopup = () => {
    sendTrace(
      "interaction",
      "Surf Post Profile Close",
      "ProfilePopup",
      "SurfPostsPopup",
      {
        interaction_type: "profile_close",
        viewed_username: selectedProfileUsername,
      },
      profileData,
    );

    setShowProfilePopup(false);
    setSelectedProfileUsername("");
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = (now - date) / (1000 * 60 * 60);

    if (diffInHours < 1) {
      const diffInMinutes = Math.floor((now - date) / (1000 * 60));
      return `${diffInMinutes}m ago`;
    } else if (diffInHours < 24) {
      const hours = Math.floor(diffInHours);
      return `${hours}h ago`;
    } else {
      const days = Math.floor(diffInHours / 24);
      return `${days}d ago`;
    }
  };

  const renderSurfPost = ({ item: post, index }) => (
    <SurfPostItem
      post={post}
      onUserPress={handleUserPress}
      getContrastingColor={getContrastingColor}
      theme={theme}
      isLastPost={index === (surfPosts?.surf_posts?.length || 0) - 1}
      profileData={profileData}
      sendTrace={sendTrace}
    />
  );

  if (!visible) return null;

  return (
    <>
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
                transform: [{ translateY }],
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
                    What are people saying?
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.minimizeButton}
                  onPress={handleMinimize}
                >
                  <Ionicons
                    name="remove"
                    size={24}
                    color={getContrastingColor(theme.primary)}
                  />
                </TouchableOpacity>
              </View>
            </View>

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
                    Loading surf posts...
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
                    onPress={fetchSurfPosts}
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
              ) : surfPosts &&
                surfPosts.surf_posts &&
                surfPosts.surf_posts.length > 0 ? (
                <FlatList
                  data={surfPosts.surf_posts}
                  renderItem={renderSurfPost}
                  keyExtractor={(item) => item.post_id}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.scrollContent}
                  style={styles.flatList}
                  bounces={false}
                  overScrollMode="never"
                />
              ) : (
                <View style={styles.emptyContainer}>
                  <Ionicons
                    name="chatbubble-outline"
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
                    No surf posts yet
                  </Text>
                  <Text
                    style={[
                      styles.emptySubtext,
                      {
                        color: getContrastingColor(theme.primary) + "60",
                      },
                    ]}
                  >
                    Be the first to share your thoughts about this event!
                  </Text>
                </View>
              )}
            </View>
          </Animated.View>
        </View>
      </Modal>

      {/* Profile Popup */}
      {showProfilePopup && selectedProfileUsername && (
        <ProfilePopup
          visible={showProfilePopup}
          onClose={handleCloseProfilePopup}
          username={selectedProfileUsername}
          navigation={navigation}
        />
      )}
    </>
  );
}

// Separate component for surf post items with voting functionality
function SurfPostItem({
  post,
  onUserPress,
  getContrastingColor,
  theme,
  isLastPost,
  profileData,
  sendTrace,
}) {
  const { showError } = useAlert();

  // Vote state
  const [voteStatus, setVoteStatus] = useState(null); // null, "tideup", "tidedown"
  const [voteCounts, setVoteCounts] = useState({
    score: post.score || 0,
    tideup: post.tideup || 0,
    tidedown: post.tidedown || 0,
  });

  // Check user's vote status when component mounts
  useEffect(() => {
    if (post.post_id) {
      checkUserVoteStatus();
    }
  }, [post.post_id]);

  const checkUserVoteStatus = async () => {
    try {
      const response = await apiService.social.surf.checkUserVote(post.post_id);
      const voteData = response.vote_status;

      setVoteStatus(voteData.has_voted ? voteData.vote_status : null);
      setVoteCounts({
        score: voteData.post_score || 0,
        tideup: voteData.post_tideup || 0,
        tidedown: voteData.post_tidedown || 0,
      });

      sendTrace(
        "performance",
        "Vote Status Check Success",
        "SurfPostsPopup",
        "SurfPostsPopup",
        {
          post_id: post.post_id,
          has_voted: voteData.has_voted,
          vote_status: voteData.vote_status,
          post_score: voteData.post_score || 0,
        },
        profileData,
      );
    } catch (error) {
      console.error("Failed to check vote status:", error);
      sendTrace(
        "error",
        "Vote Status Check Failed",
        "SurfPostsPopup",
        "SurfPostsPopup",
        {
          post_id: post.post_id,
          error_message: error.message,
          error_code: error.response?.status,
        },
        profileData,
      );
    }
  };

  const handleVote = async (voteType) => {
    if (!post.post_id) {
      console.log("❌ Vote blocked: No post ID available");
      sendTrace(
        "error",
        "Vote Blocked No Post ID",
        "SurfPostsPopup",
        "SurfPostsPopup",
        {
          vote_type: voteType,
          post_id: post.post_id,
          error_reason: "no_post_id",
        },
        profileData,
      );
      return;
    }

    sendTrace(
      "interaction",
      "Surf Post Vote Start",
      "SurfPostsPopup",
      "SurfPostsPopup",
      {
        interaction_type: "vote",
        vote_type: voteType,
        post_id: post.post_id,
        current_vote_status: voteStatus,
        current_score: voteCounts.score,
      },
      profileData,
    );

    // Immediately update UI for instant feedback
    let newVoteStatus = voteType;
    let newScore = voteCounts.score;
    let newTideup = voteCounts.tideup;
    let newTidedown = voteCounts.tidedown;

    if (voteStatus === "tideup" && voteType === "tideup") {
      // Unvote tideup
      newScore -= 1;
      newTideup -= 1;
      newVoteStatus = null;
    } else if (voteStatus === "tidedown" && voteType === "tidedown") {
      // Unvote tidedown
      newScore += 1;
      newTidedown -= 1;
      newVoteStatus = null;
    } else if (voteStatus === "tideup" && voteType === "tidedown") {
      // Switch from tideup to tidedown
      newScore -= 2;
      newTideup -= 1;
      newTidedown += 1;
    } else if (voteStatus === "tidedown" && voteType === "tideup") {
      // Switch from tidedown to tideup
      newScore += 2;
      newTideup += 1;
      newTidedown -= 1;
    } else if (!voteStatus && voteType === "tideup") {
      // New tideup vote
      newScore += 1;
      newTideup += 1;
    } else if (!voteStatus && voteType === "tidedown") {
      // New tidedown vote
      newScore -= 1;
      newTidedown += 1;
    }

    // Store original state for potential rollback
    const originalVoteStatus = voteStatus;
    const originalVoteCounts = { ...voteCounts };

    // Update UI immediately
    setVoteStatus(newVoteStatus);
    setVoteCounts({
      score: newScore,
      tideup: newTideup,
      tidedown: newTidedown,
    });

    // Make API call in background
    try {
      let response;
      if (voteType === "tideup") {
        response = await apiService.social.surf.voteOnPost(post.post_id, 1);
      } else if (voteType === "tidedown") {
        response = await apiService.social.surf.voteOnPost(post.post_id, -1);
      }
      console.log("✅ Vote API call completed:", response);

      sendTrace(
        "interaction",
        "Surf Post Vote Success",
        "SurfPostsPopup",
        "SurfPostsPopup",
        {
          interaction_type: "vote_success",
          vote_type: voteType,
          post_id: post.post_id,
          previous_vote_status: originalVoteStatus,
          new_vote_status: newVoteStatus,
          new_score: newScore,
          score_change: newScore - originalVoteCounts.score,
        },
        profileData,
      );
    } catch (error) {
      console.error("❌ Vote failed:", error);
      // Revert UI state on error
      setVoteStatus(originalVoteStatus);
      setVoteCounts(originalVoteCounts);
      showError("Error", "Failed to vote. Please try again.");

      sendTrace(
        "error",
        "Surf Post Vote Failed",
        "SurfPostsPopup",
        "SurfPostsPopup",
        {
          interaction_type: "vote_error",
          vote_type: voteType,
          post_id: post.post_id,
          error_message: error.message,
          error_code: error.response?.status,
          reverted_to_original: true,
        },
        profileData,
      );
    }
  };

  const formatTimeAgo = (timestamp) => {
    const now = new Date();
    const postTime = new Date(timestamp);
    const diffInMinutes = Math.floor((now - postTime) / (1000 * 60));

    if (diffInMinutes < 1) return "Just now";
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    return `${Math.floor(diffInMinutes / 1440)}d ago`;
  };

  return (
    <View
      style={[
        styles.postContainer,
        !isLastPost && styles.postContainerWithBorder,
      ]}
    >
      {/* Right Content */}
      <View style={styles.contentContainer}>
        {/* Header */}
        <View style={styles.postHeader}>
          <View style={styles.userInfo}>
            <TouchableOpacity
              onPress={() => {
                sendTrace(
                  "interaction",
                  "Surf Post Author Click",
                  "SurfPostsPopup",
                  "ProfilePopup",
                  {
                    interaction_type: "author_profile_click",
                    post_id: post.post_id,
                    author_username: post.user.username,
                    post_score: voteCounts.score,
                  },
                  profileData,
                );
                onUserPress(post.user.username);
              }}
              activeOpacity={0.7}
            >
              {post.user.profile_photo ? (
                <Image
                  source={{ uri: post.user.profile_photo }}
                  style={styles.avatar}
                />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Ionicons name="person" size={16} color="#666" />
                </View>
              )}
            </TouchableOpacity>
            <View style={styles.userDetails}>
              <Text
                style={[
                  styles.username,
                  {
                    color: getContrastingColor(theme.primary),
                  },
                ]}
              >
                {post.user.first_name} {post.user.last_name}
              </Text>
              <Text
                style={[
                  styles.timestamp,
                  {
                    color: getContrastingColor(theme.primary) + "60",
                  },
                ]}
              >
                {formatTimeAgo(post.created_at)}
              </Text>
            </View>
          </View>
          <TouchableOpacity style={styles.moreButton}>
            <Ionicons
              name="ellipsis-horizontal"
              size={20}
              color={getContrastingColor(theme.primary)}
            />
          </TouchableOpacity>
        </View>

        {/* Content */}
        <View style={styles.postContent}>
          <Text
            style={[
              styles.postText,
              { color: getContrastingColor(theme.primary) },
            ]}
          >
            {post.content}
          </Text>
        </View>

        {/* Tide Information */}
        <View style={styles.tideInfo}>
          <View style={styles.tideInfoRow}>
            <View style={styles.tideItem}>
              <TouchableOpacity
                style={[
                  styles.tideButton,
                  voteStatus === "tideup" && styles.tideButtonActive,
                ]}
                onPress={() => handleVote("tideup")}
              >
                <Ionicons
                  name="heart"
                  size={20}
                  color={
                    voteStatus === "tideup"
                      ? "#FF69B4"
                      : getContrastingColor(theme.primary)
                  }
                />
              </TouchableOpacity>
            </View>
            <View style={styles.tideItem}>
              <Text
                style={[
                  styles.tideCount,
                  {
                    color: getContrastingColor(theme.primary),
                  },
                ]}
              >
                {voteCounts.score}
              </Text>
            </View>
            <View style={styles.tideItem}>
              <TouchableOpacity
                style={[
                  styles.tideButton,
                  voteStatus === "tidedown" && styles.tideButtonActive,
                ]}
                onPress={() => handleVote("tidedown")}
              >
                <Ionicons
                  name="heart-dislike"
                  size={20}
                  color={
                    voteStatus === "tidedown"
                      ? "#FF69B4"
                      : getContrastingColor(theme.primary)
                  }
                />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </View>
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
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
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
  },
  minimizeButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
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
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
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
  // Post item styles
  postContainer: {
    padding: 16,
    flexDirection: "row",
  },
  postContainerWithBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
  },
  imageContainer: {
    marginRight: 16,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "column",
    gap: 10,
  },
  postImage: {
    width: 90,
    height: 90,
    borderRadius: 10,
    resizeMode: "cover",
  },
  postImagePlaceholder: {
    width: 90,
    height: 90,
    borderRadius: 10,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  contentContainer: {
    flex: 1,
  },
  postHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  userInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 8,
  },
  avatarPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  userDetails: {
    flex: 1,
  },
  username: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: getFont("bold"),
  },
  timestamp: {
    fontSize: 12,
    fontFamily: getFont("regular"),
  },
  moreButton: {
    padding: 4,
  },
  postTypeContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  postTypeText: {
    fontSize: 12,
    marginLeft: 4,
    fontFamily: getFont("regular"),
  },
  postContent: {
    marginBottom: 12,
  },
  postText: {
    fontSize: 16,
    lineHeight: 18,
    fontFamily: getFont("regular"),
  },
  tideInfo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginBottom: 12,
    gap: 16,
  },
  tideInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 26,
    padding: 6,
    paddingHorizontal: 8,
  },
  tideItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  tideCount: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: getFont("semiBold"),
  },
  tideButton: {
    padding: 5,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
    transform: [{ scale: 0.9 }],
    overflow: "hidden",
    alignSelf: "flex-end",
    alignItems: "center",
    justifyContent: "center",
    alignContent: "center",
  },
  tideButtonActive: {
    backgroundColor: "rgba(255, 105, 180, 0.2)",
    borderColor: "rgba(255, 105, 180, 0.3)",
  },
});

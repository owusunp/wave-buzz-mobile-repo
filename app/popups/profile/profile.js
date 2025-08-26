import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ActivityIndicator,
  Dimensions,
  PanResponder,
  Animated,
  ImageBackground,
  Share,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getFont } from "../../components/FontProvider";
import apiService from "../../../utilities/apiService";
import deepLinking from "../../services/deepLinking";
import { useAlert } from "../../components/alerts";

const { width, height: SCREEN_HEIGHT } = Dimensions.get("window");

const ProfilePopup = ({
  visible,
  onClose,
  username,
  onFriendRemoved,
  navigation,
}) => {
  const { showError, showSuccess } = useAlert();
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [friendProfileVisible, setFriendProfileVisible] = useState(false);
  const [selectedFriendUsername, setSelectedFriendUsername] = useState("");
  const [friendRequestStatus, setFriendRequestStatus] = useState(null);
  const [friendRequestLoading, setFriendRequestLoading] = useState(false);
  const [currentUserProfile, setCurrentUserProfile] = useState(null);

  // Animation for swipe to close/expand
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const scrollViewRef = useRef(null);

  // Define the limits for modal movement
  const MODAL_MIN_HEIGHT = SCREEN_HEIGHT * 0.3;
  const MODAL_MAX_HEIGHT = SCREEN_HEIGHT * 0.9;
  const MODAL_DEFAULT_HEIGHT = SCREEN_HEIGHT * 0.8;

  // Calculate movement limits
  const MAX_UPWARD_MOVEMENT =
    ((MODAL_MAX_HEIGHT - MODAL_DEFAULT_HEIGHT) / SCREEN_HEIGHT) * SCREEN_HEIGHT;
  const MAX_DOWNWARD_MOVEMENT = SCREEN_HEIGHT;

  // Pan responder for swipe to close/expand
  const panResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (evt, gestureState) => {
      return Math.abs(gestureState.dy) > 5 && Math.abs(gestureState.dx) < 100;
    },
    onPanResponderMove: (evt, gestureState) => {
      const { dy } = gestureState;

      if (dy > 0) {
        translateY.setValue(dy);
        const progress = Math.min(dy / 300, 1);
        opacity.setValue(1 - progress * 0.5);
      } else {
        const limitedDy = Math.max(dy, -MAX_UPWARD_MOVEMENT);
        translateY.setValue(limitedDy);
        const progress = Math.abs(limitedDy) / MAX_UPWARD_MOVEMENT;
        opacity.setValue(1 + progress * 0.1);
      }
    },
    onPanResponderRelease: (evt, gestureState) => {
      const { dy, vy } = gestureState;

      if (dy > 0) {
        if (dy > 150 || vy > 1.5) {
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
        if (Math.abs(dy) > 100 || Math.abs(vy) > 1.5) {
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
  });

  useEffect(() => {
    if (visible && username) {
      fetchProfileData();
    }
  }, [visible, username]);

  // Reset animation values when popup opens
  useEffect(() => {
    if (visible) {
      translateY.setValue(0);
      opacity.setValue(1);
    }
  }, [visible]);

  // Fetch current user profile for OTEL tracing
  useEffect(() => {
    const fetchCurrentUserProfile = async () => {
      try {
        const response = await apiService.account.getUserProfileOverview();
        setCurrentUserProfile(response);
      } catch (error) {
        console.warn(
          "Failed to fetch current user profile for tracing:",
          error,
        );
      }
    };
    fetchCurrentUserProfile();
  }, []);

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
          screen: "ProfilePopup",
          profile_username: username,
          ...attributes,
        },
      };
      await apiService.social.tracing.sendTraceBatch([trace]);
    } catch (error) {
      console.warn("Failed to send trace:", error);
    }
  };

  const fetchProfileData = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiService.social.getUserProfile(username);
      setProfileData(data.user_details);

      // Check friend request status
      await checkFriendRequestStatus();
    } catch (err) {
      setError("Failed to load profile.");
    } finally {
      setLoading(false);
    }
  };

  const checkFriendRequestStatus = async () => {
    try {
      setFriendRequestLoading(true);
      console.log("Checking friend request status for:", username);
      const response =
        await apiService.social.checkFriendRequestStatus(username);
      console.log("Friend request status response:", response);
      setFriendRequestStatus(response.friend_request_status);
    } catch (err) {
      console.error("Failed to check friend request status:", err);
      console.error("Error details:", err.response?.data || err.message);
      // Don't show error to user, just set default status
      setFriendRequestStatus({
        status: "no_request",
        can_send_request: true,
        can_accept_request: false,
        can_cancel_request: false,
        can_decline_request: false,
        can_remove_friend: false,
      });
    } finally {
      setFriendRequestLoading(false);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const handleClose = () => {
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
    const minimizePosition = SCREEN_HEIGHT - MODAL_MIN_HEIGHT;
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: minimizePosition,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }),
      Animated.spring(opacity, {
        toValue: 1,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleFriendPress = (friendUsername) => {
    setSelectedFriendUsername(friendUsername);
    setFriendProfileVisible(true);
  };

  const handleCloseFriendProfile = () => {
    setFriendProfileVisible(false);
    setSelectedFriendUsername("");
  };

  const handleOpenMessageScreen = () => {
    // Close the profile popup first
    onClose();

    // Navigate to MessageScreen with the user data
    // We need to pass this through a navigation prop or callback
    if (profileData?.user) {
      // Create a message object similar to what MessagesScreen expects
      const messageData = {
        username: profileData.user.username,
        first_name: profileData.user.first_name,
        last_name: profileData.user.last_name,
        profile_photo: profileData.profile?.profile_photo,
      };

      // Use the navigation prop to navigate to Message screen
      // This assumes the ProfilePopup receives a navigation prop
      if (navigation) {
        navigation.navigate("Message", {
          message: messageData,
        });
      }
    }
  };

  const handleSendFriendRequest = async () => {
    try {
      setFriendRequestLoading(true);
      console.log("Sending friend request to:", username);
      const response = await apiService.social.sendFriendRequest(username);
      console.log("Friend request sent successfully:", response);
      // Refresh the friend request status
      setFriendRequestLoading(false);
      // Add a small delay to ensure backend has processed the request
      setTimeout(async () => {
        await checkFriendRequestStatus();
      }, 500);
    } catch (err) {
      console.error("Failed to send friend request:", err);
      console.error("Error details:", err.response?.data || err.message);
      setFriendRequestLoading(false);
    }
  };

  const handleCancelFriendRequest = async () => {
    try {
      setFriendRequestLoading(true);
      console.log("Canceling friend request to:", username);
      const response = await apiService.social.cancelFriendRequest(username);
      console.log("Friend request canceled successfully:", response);
      // Refresh the friend request status
      setFriendRequestLoading(false);
      setTimeout(async () => {
        await checkFriendRequestStatus();
      }, 500);
    } catch (err) {
      console.error("Failed to cancel friend request:", err);
      console.error("Error details:", err.response?.data || err.message);
      setFriendRequestLoading(false);
    }
  };

  const handleAcceptFriendRequest = async () => {
    try {
      setFriendRequestLoading(true);
      console.log("Accepting friend request from:", username);
      const response = await apiService.social.acceptFriendRequest(username);
      console.log("Friend request accepted successfully:", response);
      // Refresh the friend request status
      setFriendRequestLoading(false);
      setTimeout(async () => {
        await checkFriendRequestStatus();
      }, 500);
    } catch (err) {
      console.error("Failed to accept friend request:", err);
      console.error("Error details:", err.response?.data || err.message);
      setFriendRequestLoading(false);
    }
  };

  const handleDeclineFriendRequest = async () => {
    try {
      setFriendRequestLoading(true);
      console.log("Declining friend request from:", username);
      const response = await apiService.social.declineFriendRequest(username);
      console.log("Friend request declined successfully:", response);
      // Refresh the friend request status
      setFriendRequestLoading(false);
      setTimeout(async () => {
        await checkFriendRequestStatus();
      }, 500);
    } catch (err) {
      console.error("Failed to decline friend request:", err);
      console.error("Error details:", err.response?.data || err.message);
      setFriendRequestLoading(false);
    }
  };

  const handleRemoveFriend = async () => {
    try {
      setFriendRequestLoading(true);
      console.log("Removing friend:", username);
      const response = await apiService.social.removeFriend(username);
      console.log("Friend removed successfully:", response);

      // Call the callback to notify parent component
      if (onFriendRemoved) {
        onFriendRemoved(username);
      }

      // Refresh the friend request status
      setFriendRequestLoading(false);
      setTimeout(async () => {
        await checkFriendRequestStatus();
      }, 500);
    } catch (err) {
      console.error("Failed to remove friend:", err);
      console.error("Error details:", err.response?.data || err.message);
      setFriendRequestLoading(false);
    }
  };

  const handleShareProfile = async () => {
    sendTrace(
      "interaction",
      "Profile Share Start",
      "ProfilePopup",
      "ProfilePopup",
      {
        interaction_type: "profile_share",
        share_method: "native_share",
      },
      currentUserProfile,
    );

    try {
      const deepLinkURL = deepLinking.generateProfileURL(username);

      // Get profile display name
      const displayName = profileData?.user?.first_name
        ? `${profileData.user.first_name} ${profileData.user.last_name || ""}`.trim()
        : username;

      // Create share content
      const shareContent = {
        title: `${displayName} is on WAVE.!`,
        message: `${displayName} wants to be friends!`,
        url: deepLinkURL,
      };

      // Note: The native share sheet will handle image preview through the deep link URL
      // The linked page (https://wave.buzz/profile/{username}) should have proper Open Graph metadata
      if (profileData?.profile?.profile_photo) {
        console.log(
          "🖼️ Profile photo available for share preview:",
          profileData.profile.profile_photo,
        );
      }

      const result = await Share.share(shareContent);

      if (result.action === Share.sharedAction) {
        console.log("✅ Profile shared successfully");
        sendTrace(
          "interaction",
          "Profile Share Success",
          "ProfilePopup",
          "ProfilePopup",
          {
            interaction_type: "profile_share_success",
            share_method: "native_share",
            share_result: result.action,
            deep_link_url: deepLinkURL,
            has_image: !!profileData?.profile?.profile_photo,
            image_url: profileData?.profile?.profile_photo || null,
          },
          currentUserProfile,
        );
      }
    } catch (error) {
      console.error("❌ Error sharing profile:", error);
      showError("Error", "Failed to share profile");
      sendTrace(
        "error",
        "Profile Share Failed",
        "ProfilePopup",
        "ProfilePopup",
        {
          interaction_type: "profile_share_error",
          share_method: "native_share",
          error_message: error.message,
          has_image: !!profileData?.profile?.profile_photo,
        },
        currentUserProfile,
      );
    }
  };

  const renderEventCard = (event, type) => (
    <TouchableOpacity key={event.eventId} style={styles.eventCard}>
      <Image source={{ uri: event.header_photo }} style={styles.eventImage} />
      <View style={styles.eventInfo}>
        <Text style={styles.eventTitle} numberOfLines={1}>
          {event.title || "Untitled Event"}
        </Text>
      </View>
    </TouchableOpacity>
  );

  const renderSection = (title, data, renderItem, emptyMessage) => {
    // Don't render section if no data
    if (!data || data.length === 0) {
      return null;
    }

    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
        >
          {data.map(renderItem)}
        </ScrollView>
      </View>
    );
  };

  const renderActionButtons = () => {
    if (!friendRequestStatus || friendRequestLoading) {
      return (
        <View style={styles.actionsContainerContent}>
          <View style={styles.actionLoadingButton}>
            <ActivityIndicator size="small" color="#FFFFFF" />
            <Text style={styles.actionLoadingText}>Loading...</Text>
          </View>
        </View>
      );
    }

    const {
      status,
      can_send_request,
      can_accept_request,
      can_cancel_request,
      can_decline_request,
      can_remove_friend,
    } = friendRequestStatus;

    console.log("Rendering action buttons with status:", {
      status,
      can_send_request,
      can_accept_request,
      can_cancel_request,
      can_decline_request,
      can_remove_friend,
    });
    // If they are friends, show remove friend button
    if (status === "friends" || can_remove_friend) {
      return (
        <View style={styles.actionsContainer}>
          <View style={styles.actionsContainerContent}>
            <TouchableOpacity
              style={styles.actionRemoveButton}
              onPress={handleRemoveFriend}
              disabled={friendRequestLoading}
            >
              <Text style={styles.actionRemoveButtonText}>Remove</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionInboxButton}
              onPress={handleOpenMessageScreen}
            >
              <Text style={styles.actionInboxButtonText}>Inbox</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={styles.actionShareButtonFull}
            onPress={handleShareProfile}
          >
            <Ionicons name="share-outline" size={20} color="#FFFFFF" />
            <Text style={styles.actionShareButtonText}>Share Profile</Text>
          </TouchableOpacity>
        </View>
      );
    }

    // If user can send request
    if (can_send_request) {
      return (
        <View style={styles.actionsContainer}>
          <View style={styles.actionsContainerContent}>
            <TouchableOpacity
              style={styles.actionConnectButton}
              onPress={() => {
                console.log("Connect button pressed for:", username);
                handleSendFriendRequest();
              }}
              disabled={friendRequestLoading}
            >
              <Text style={styles.actionConnectButtonText}>Connect</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionInboxButton}
              onPress={handleOpenMessageScreen}
            >
              <Text style={styles.actionInboxButtonText}>Inbox</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={styles.actionShareButtonFull}
            onPress={handleShareProfile}
          >
            <Ionicons name="share-outline" size={20} color="#FFFFFF" />
            <Text style={styles.actionShareButtonText}>Share Profile</Text>
          </TouchableOpacity>
        </View>
      );
    }

    // If user can cancel request (they sent it)
    if (can_cancel_request) {
      return (
        <View style={styles.actionsContainer}>
          <View style={styles.actionsContainerContent}>
            <TouchableOpacity
              style={styles.actionCancelButton}
              onPress={handleCancelFriendRequest}
              disabled={friendRequestLoading}
            >
              <Text style={styles.actionCancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionInboxButton}
              onPress={handleOpenMessageScreen}
            >
              <Text style={styles.actionInboxButtonText}>Inbox</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={styles.actionShareButtonFull}
            onPress={handleShareProfile}
          >
            <Ionicons name="share-outline" size={20} color="#FFFFFF" />
            <Text style={styles.actionShareButtonText}>Share Profile</Text>
          </TouchableOpacity>
        </View>
      );
    }

    // If user can accept/decline request (they received it)
    if (can_accept_request || can_decline_request) {
      return (
        <View style={styles.actionsContainer}>
          <View style={styles.actionsContainerContent}>
            <TouchableOpacity
              style={styles.actionAcceptButton}
              onPress={handleAcceptFriendRequest}
              disabled={friendRequestLoading}
            >
              <Text style={styles.actionAcceptButtonText}>Accept</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionDeclineButton}
              onPress={handleDeclineFriendRequest}
              disabled={friendRequestLoading}
            >
              <Text style={styles.actionDeclineButtonText}>Decline</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={styles.actionShareButtonFull}
            onPress={handleShareProfile}
          >
            <Ionicons name="share-outline" size={20} color="#FFFFFF" />
            <Text style={styles.actionShareButtonText}>Share Profile</Text>
          </TouchableOpacity>
        </View>
      );
    }

    // Default case - show connect button
    return (
      <View style={styles.actionsContainer}>
        <View style={styles.actionsContainerContent}>
          <TouchableOpacity
            style={styles.actionConnectButton}
            onPress={() => {
              console.log("Connect button pressed for:", username);
              handleSendFriendRequest();
            }}
            disabled={friendRequestLoading}
          >
            <Text style={styles.actionConnectButtonText}>Connect</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionInboxButton}
            onPress={handleOpenMessageScreen}
          >
            <Text style={styles.actionInboxButtonText}>Inbox</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={styles.actionShareButtonFull}
          onPress={handleShareProfile}
        >
          <Ionicons name="share-outline" size={20} color="#FFFFFF" />
          <Text style={styles.actionShareButtonText}>Share Profile</Text>
        </TouchableOpacity>
      </View>
    );
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={handleMinimize}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => {}}
          style={{ flex: 1, justifyContent: "flex-end" }}
        >
          <Animated.View
            style={[
              styles.modalContainer,
              {
                transform: [{ translateY }],
                opacity,
              },
            ]}
          >
            {/* Blurred Background */}
            {profileData?.profile?.profile_photo && (
              <ImageBackground
                source={{
                  uri: profileData.profile.profile_photo,
                }}
                style={styles.backgroundImage}
                blurRadius={20}
              >
                <View style={styles.backgroundOverlay} />
              </ImageBackground>
            )}

            {/* Header with drag handle */}
            <View style={styles.header} {...panResponder.panHandlers}>
              <View style={styles.dragHandle} />
              <View style={styles.headerContent}>
                <Text style={styles.title}>
                  {profileData?.user?.username || "Profile"}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={handleClose}
              >
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Content */}
            <View style={styles.content}>
              {loading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color="#FFFFFF" />
                  <Text style={styles.loadingText}>Feeling the WAVE...</Text>
                </View>
              ) : error ? (
                <View style={styles.errorContainer}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={60}
                    color="#FF3B30"
                  />
                  <Text style={styles.errorTitle}>Failed to Load</Text>
                  <Text style={styles.errorText}>{error}</Text>
                  <TouchableOpacity
                    style={styles.retryButton}
                    onPress={fetchProfileData}
                  >
                    <Text style={styles.retryButtonText}>Try Again</Text>
                  </TouchableOpacity>
                </View>
              ) : profileData ? (
                <ScrollView
                  style={styles.scrollContent}
                  showsVerticalScrollIndicator={false}
                >
                  {/* Profile Header */}
                  <View style={styles.profileHeader}>
                    <Image
                      source={{
                        uri: profileData.profile?.profile_photo,
                      }}
                      style={styles.profilePhoto}
                    />
                    <View style={styles.profileInfo}>
                      <Text style={styles.fullName}>
                        {profileData.user?.first_name || ""}{" "}
                        {profileData.user?.last_name || ""}
                      </Text>
                      <Text style={styles.username}>
                        {profileData.user?.username || ""}
                      </Text>
                      {profileData.profile?.college?.name && (
                        <Text style={styles.college}>
                          {profileData.profile.college.name}
                        </Text>
                      )}
                    </View>
                  </View>

                  {/* Stats */}
                  <View style={styles.statsContainer}>
                    <View style={styles.statItem}>
                      <Text style={styles.statNumber}>
                        {profileData.profile?.friend_amount || 0}
                      </Text>
                      <Text style={styles.statLabel}>Friends</Text>
                    </View>
                    <View style={styles.statItem}>
                      <Text style={styles.statNumber}>
                        {profileData.profile?.crew_memberships?.length || 0}
                      </Text>
                      <Text style={styles.statLabel}>Crews</Text>
                    </View>
                    <View style={styles.statItem}>
                      <Text style={styles.statNumber}>
                        {profileData.profile?.favorite_events?.length || 0}
                      </Text>
                      <Text style={styles.statLabel}>Favorites</Text>
                    </View>
                  </View>

                  {renderActionButtons()}

                  {/* Friends */}
                  {renderSection(
                    `Some friends`,
                    profileData.profile?.friends || [],
                    (friend) => (
                      <TouchableOpacity
                        key={friend.user_id}
                        style={styles.friendCard}
                        onPress={() => handleFriendPress(friend.username)}
                        activeOpacity={0.7}
                      >
                        <Image
                          source={{
                            uri: friend.profile_photo,
                          }}
                          style={styles.friendPhoto}
                        />
                        <Text style={styles.friendName} numberOfLines={1}>
                          {friend.first_name}
                        </Text>
                      </TouchableOpacity>
                    ),
                    "No friends yet",
                  )}

                  {/* Favorite Events */}
                  {renderSection(
                    `${profileData?.user?.first_name || "User"}'s Favorites`,
                    profileData.profile?.favorite_events || [],
                    (event) => renderEventCard(event, "favorite"),
                    "No favorite events",
                  )}

                  {/* Purchased Events */}
                  {renderSection(
                    `Some of ${profileData?.user?.first_name || "User"}'s Experiences`,
                    profileData.profile?.purchased_events || [],
                    (event) => renderEventCard(event, "purchased"),
                    "No purchased events",
                  )}

                  {/* Hosted Events */}
                  {renderSection(
                    `${profileData?.user?.first_name || "User"} has hosted`,
                    profileData.profile?.hosted_events || [],
                    (event) => renderEventCard(event, "hosted"),
                    "No hosted events",
                  )}
                </ScrollView>
              ) : null}
            </View>
          </Animated.View>
        </TouchableOpacity>
      </TouchableOpacity>

      {/* Friend Profile Popup */}
      <ProfilePopup
        visible={friendProfileVisible}
        onClose={handleCloseFriendProfile}
        username={selectedFriendUsername}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: "rgba(0, 0, 0, 0.94)",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    height: SCREEN_HEIGHT * 0.8,
    paddingTop: 20,
    maxHeight: SCREEN_HEIGHT * 0.9,
    minHeight: SCREEN_HEIGHT * 0.3,
    overflow: "hidden",
  },
  backgroundImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  backgroundOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    position: "relative",
  },
  dragHandle: {
    width: 40,
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 20,
  },
  headerContent: {
    alignItems: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
    marginBottom: 4,
  },
  closeButton: {
    position: "absolute",
    top: 20,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    flex: 1,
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
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 16,
  },
  profilePhoto: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  profileInfo: {
    flex: 1,
  },
  fullName: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 4,
    fontFamily: getFont("bold"),
  },
  username: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.7)",
    marginBottom: 8,
    fontFamily: getFont("regular"),
  },
  college: {
    fontSize: 14,
    color: "#FFFFFF",
    marginBottom: 2,
    fontFamily: getFont("semibold"),
  },
  location: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.7)",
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
    fontSize: 24,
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
  actionsContainer: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 16,
  },
  actionsContainerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 16,
  },
  actionConnectButton: {
    backgroundColor: "rgb(0, 127, 150)",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    flex: 1,
  },
  actionConnectButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: getFont("semibold"),
  },
  actionInboxButton: {
    backgroundColor: "transparent",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    borderWidth: 3,
    borderColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    flex: 1,
  },
  actionInboxButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: getFont("semibold"),
  },
  actionShareButton: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    flex: 1,
  },
  actionShareButtonFull: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
  },
  actionShareButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: getFont("semibold"),
  },
  actionLoadingButton: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
  },
  actionLoadingText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: getFont("semibold"),
  },
  actionRemoveButton: {
    backgroundColor: "#FF3B30",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    flex: 1,
  },
  actionRemoveButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: getFont("semibold"),
  },
  actionCancelButton: {
    backgroundColor: "#FF9500",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    flex: 1,
  },
  actionCancelButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: getFont("semibold"),
  },
  actionAcceptButton: {
    backgroundColor: "#34C759",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    flex: 1,
  },
  actionAcceptButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: getFont("semibold"),
  },
  actionDeclineButton: {
    backgroundColor: "#FF3B30",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    flex: 1,
  },
  actionDeclineButtonText: {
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
    marginHorizontal: -10,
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
  eventDate: {
    color: "rgba(255, 255, 255, 0.7)",
    fontSize: 12,
    marginBottom: 2,
    fontFamily: getFont("regular"),
  },
  eventHost: {
    color: "rgba(255, 255, 255, 0.7)",
    fontSize: 10,
    fontFamily: getFont("regular"),
  },
  emptyText: {
    color: "rgba(255, 255, 255, 0.7)",
    fontSize: 14,
    textAlign: "center",
    fontStyle: "italic",
    fontFamily: getFont("regular"),
  },
  friendCard: {
    width: 100,
    alignItems: "center",
    gap: 8,
  },
  friendPhoto: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  friendName: {
    color: "#FFFFFF",
    fontSize: 12,
    fontFamily: getFont("semibold"),
    textAlign: "center",
  },
});

export default ProfilePopup;

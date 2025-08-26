import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getFont } from "../../components/FontProvider";
import apiService from "../../../utilities/apiService";
import ProfilePopup from "../../popups/profile/profile";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAlert } from "../../components/alerts";
import metrics from "../../utilities/metrics";

const RequestsList = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);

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
          screen: "RequestsList",
          ...attributes,
        },
      };
      await apiService.social.tracing.sendTraceBatch([trace]);
    } catch (error) {
      console.warn("Failed to send trace:", error);
    }
  };
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Custom alert hook
  const { showConfirmation, showError, showSuccess } = useAlert();

  // Data states
  const [sentFriendRequests, setSentFriendRequests] = useState([]);
  const [receivedFriendRequests, setReceivedFriendRequests] = useState([]);
  const [sentCrewInvites, setSentCrewInvites] = useState([]);
  const [receivedCrewInvites, setReceivedCrewInvites] = useState([]);

  // Popup states
  const [showProfilePopup, setShowProfilePopup] = useState(false);
  const [selectedProfileUsername, setSelectedProfileUsername] = useState("");

  // Listen for notification-triggered refresh
  useEffect(() => {
    const checkForRefreshTrigger = () => {
      if (global.triggerRequestsRefresh) {
        // Clear the global trigger
        global.triggerRequestsRefresh = false;

        // Refresh the requests
        console.log("🔄 Auto-refreshing requests from notification");
        fetchAllRequests(true);
      }
    };

    // Check immediately and also set up an interval
    checkForRefreshTrigger();
    const interval = setInterval(checkForRefreshTrigger, 1000);

    return () => clearInterval(interval);
  }, []);

  const fetchAllRequests = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      // Fetch all requests in parallel
      const [
        sentFriendResponse,
        receivedFriendResponse,
        sentCrewResponse,
        receivedCrewResponse,
      ] = await Promise.all([
        apiService.social.getSentFriendRequests(),
        apiService.social.getReceivedFriendRequests(),
        apiService.social.getSentCrewInvites(),
        apiService.social.getReceivedCrewInvites(),
      ]);

      setSentFriendRequests(sentFriendResponse.sent_requests || []);
      setReceivedFriendRequests(receivedFriendResponse.received_requests || []);
      setSentCrewInvites(sentCrewResponse.sent_crew_invites || []);
      setReceivedCrewInvites(receivedCrewResponse.received_crew_invites || []);
    } catch (err) {
      console.error("Error fetching requests:", err);
      setError("Failed to load requests. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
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
      "RequestsList Component Mount",
      "SocialScreen",
      "RequestsList",
      {
        screen_type: "social_requests",
      },
      profileData,
    );

    fetchAllRequests();
  }, []);

  const onRefresh = () => {
    fetchAllRequests(true);
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      return "Yesterday";
    } else if (diffDays < 7) {
      return `${diffDays} days ago`;
    } else {
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "pending":
        return "#FF9500";
      case "canceled":
        return "#FF3B30";
      case "declined":
        return "#FF3B30";
      default:
        return "#8E8E93";
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case "pending":
        return "Pending";
      case "canceled":
        return "Canceled";
      case "declined":
        return "Declined";
      default:
        return status;
    }
  };

  const handleAcceptFriendRequest = async (username) => {
    try {
      // Send interaction trace
      sendTrace(
        "interaction",
        "Accept Friend Request",
        "RequestsList",
        "RequestsList",
        {
          interaction_type: "friend_request_accept",
          target_username: username,
          received_requests_count: receivedFriendRequests.length,
        },
        profileData,
      );

      // Immediately remove the request from UI for better UX
      setReceivedFriendRequests((prev) =>
        prev.filter((req) => req.user?.username !== username),
      );

      // Make the API call
      await apiService.social.acceptFriendRequest(username);

      // Send success trace
      sendTrace(
        "interaction",
        "Friend Request Accept Success",
        "RequestsList",
        "RequestsList",
        {
          interaction_type: "friend_request_accept_success",
          target_username: username,
        },
        profileData,
      );

      // Refresh in background to sync with server
      setTimeout(() => {
        fetchAllRequests(true);
      }, 1000);
    } catch (err) {
      console.error("Error accepting friend request:", err);
      showError("Error", "Failed to accept friend request.");
      // If error, refresh to restore the item
      fetchAllRequests(true);
    }
  };

  const handleDeclineFriendRequest = async (username) => {
    showConfirmation(
      "Decline Request",
      `Are you sure you want to decline the friend request from ${username}?`,
      async () => {
        try {
          // Immediately remove the request from UI for better UX
          setReceivedFriendRequests((prev) =>
            prev.filter((req) => req.user?.username !== username),
          );

          // Make the API call
          await apiService.social.declineFriendRequest(username);

          // Refresh in background to sync with server
          setTimeout(() => {
            fetchAllRequests(true);
          }, 1000);
        } catch (err) {
          console.error("Error declining friend request:", err);
          showError("Error", "Failed to decline friend request.");
          // If error, refresh to restore the item
          fetchAllRequests(true);
        }
      },
      () => {
        // Cancel callback - do nothing
      },
    );
  };

  const handleCancelFriendRequest = async (requestId, username) => {
    showConfirmation(
      "Cancel Request",
      `Are you sure you want to cancel your friend request to ${username}?`,
      async () => {
        try {
          // Immediately remove the request from UI for better UX
          setSentFriendRequests((prev) =>
            prev.filter((req) => req.request_id !== requestId),
          );

          // Make the API call
          await apiService.social.cancelFriendRequest(username);

          // Refresh in background to sync with server
          setTimeout(() => {
            fetchAllRequests(true);
          }, 1000);
        } catch (err) {
          console.error("Error canceling friend request:", err);
          showError("Error", "Failed to cancel friend request.");
          // If error, refresh to restore the item
          fetchAllRequests(true);
        }
      },
      () => {
        // Cancel callback - do nothing
      },
    );
  };

  const handleViewProfile = (username) => {
    setSelectedProfileUsername(username);
    setShowProfilePopup(true);
  };

  const handleCloseProfilePopup = () => {
    setShowProfilePopup(false);
    setSelectedProfileUsername("");
  };

  const handleAcceptCrewInvite = async (requestId) => {
    try {
      // Immediately remove the invite from UI for better UX
      setReceivedCrewInvites((prev) =>
        prev.filter((req) => req.request_id !== requestId),
      );

      // Make the API call
      await apiService.social.acceptCrewInvite(requestId);

      // Refresh in background to sync with server
      setTimeout(() => {
        fetchAllRequests(true);
      }, 1000);
    } catch (err) {
      console.error("Error accepting crew invite:", err);
      showError("Error", "Failed to accept crew invite.");
      // If error, refresh to restore the item
      fetchAllRequests(true);
    }
  };

  const handleDeclineCrewInvite = async (requestId, crewName) => {
    showConfirmation(
      "Decline Invite",
      `Are you sure you want to decline the crew invite for ${crewName}?`,
      async () => {
        try {
          // Immediately remove the invite from UI for better UX
          setReceivedCrewInvites((prev) =>
            prev.filter((req) => req.request_id !== requestId),
          );

          // Make the API call
          await apiService.social.declineCrewInvite(requestId);

          // Refresh in background to sync with server
          setTimeout(() => {
            fetchAllRequests(true);
          }, 1000);
        } catch (err) {
          console.error("Error declining crew invite:", err);
          showError("Error", "Failed to decline crew invite.");
          // If error, refresh to restore the item
          fetchAllRequests(true);
        }
      },
      () => {
        // Cancel callback - do nothing
      },
    );
  };

  const handleCancelCrewInvite = async (requestId, crewId) => {
    showConfirmation(
      "Cancel Invite",
      `Are you sure you want to cancel your crew invite?`,
      async () => {
        try {
          // Immediately remove the invite from UI for better UX
          setSentCrewInvites((prev) =>
            prev.filter((req) => req.request_id !== requestId),
          );

          // Make the API call
          await apiService.social.cancelCrewInvite(requestId);

          // Refresh in background to sync with server
          setTimeout(() => {
            fetchAllRequests(true);
          }, 1000);
        } catch (err) {
          console.error("Error canceling crew invite:", err);
          showError("Error", "Failed to cancel crew invite.");
          // If error, refresh to restore the item
          fetchAllRequests(true);
        }
      },
      () => {
        // Cancel callback - do nothing
      },
    );
  };

  const renderUserItem = (user, type, status, requestId, createdAt) => (
    <View key={requestId} style={styles.requestItem}>
      <TouchableOpacity
        style={styles.userInfo}
        onPress={() => handleViewProfile(user.username)}
        activeOpacity={0.7}
      >
        <Image
          source={{
            uri: user.profile_photo || "https://via.placeholder.com/60",
          }}
          style={styles.userPhoto}
        />
        <View style={styles.userDetails}>
          <Text style={styles.userName}>
            {user.first_name} {user.last_name}
          </Text>
          <Text style={styles.userUsername}>@{user.username}</Text>
          <View style={styles.requestMeta}>
            <Text style={styles.requestType}>{type}</Text>
            <Text style={styles.requestDate}>{formatDate(createdAt)}</Text>
          </View>
        </View>
      </TouchableOpacity>

      <View style={styles.requestActions}>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: getStatusColor(status) },
          ]}
        >
          <Text style={styles.statusText}>{getStatusText(status)}</Text>
        </View>

        {type === "Friend Request" && status === "pending" && (
          <View style={styles.actionButtons}>
            {receivedFriendRequests.some(
              (req) => req.request_id === requestId,
            ) ? (
              // Received request - show accept/decline
              <>
                <TouchableOpacity
                  style={[styles.actionButton, styles.acceptButton]}
                  onPress={() => handleAcceptFriendRequest(user.username)}
                >
                  <Text style={styles.actionButtonText}>Accept</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, styles.declineButton]}
                  onPress={() => handleDeclineFriendRequest(user.username)}
                >
                  <Text style={styles.actionButtonText}>Decline</Text>
                </TouchableOpacity>
              </>
            ) : (
              // Sent request - show cancel
              <TouchableOpacity
                style={[styles.actionButton, styles.cancelButton]}
                onPress={() =>
                  handleCancelFriendRequest(requestId, user.username)
                }
              >
                <Text style={styles.actionButtonText}>Cancel</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    </View>
  );

  const renderCrewItem = (
    crew,
    type,
    status,
    requestId,
    createdAt,
    sender = null,
  ) => (
    <View key={requestId} style={styles.requestItem}>
      <View style={styles.userInfo}>
        <Image
          source={{
            uri:
              crew.crew_image ||
              crew.photo ||
              crew.image ||
              "https://via.placeholder.com/60",
          }}
          style={styles.userPhoto}
        />
        <View style={styles.userDetails}>
          <Text style={styles.userName}>{crew.name}</Text>
          {sender && (
            <Text style={styles.senderInfo}>
              Invited by {sender.first_name} {sender.last_name}
            </Text>
          )}
          <Text style={styles.userUsername}>
            @{crew.crew_username || crew.username || crew.name}
          </Text>
          <View style={styles.requestMeta}>
            <Text style={styles.requestType}>{type}</Text>
            <Text style={styles.requestDate}>{formatDate(createdAt)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.requestActions}>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: getStatusColor(status) },
          ]}
        >
          <Text style={styles.statusText}>{getStatusText(status)}</Text>
        </View>

        {(type === "Crew Invite Received" || type === "Crew Invite Sent") &&
          status === "pending" && (
            <View style={styles.actionButtons}>
              {sender ? (
                // Received invite - show accept/decline
                <>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.acceptButton]}
                    onPress={() => handleAcceptCrewInvite(requestId)}
                  >
                    <Text style={styles.actionButtonText}>Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.declineButton]}
                    onPress={() =>
                      handleDeclineCrewInvite(requestId, crew.name)
                    }
                  >
                    <Text style={styles.actionButtonText}>Decline</Text>
                  </TouchableOpacity>
                </>
              ) : (
                // Sent invite - show cancel
                <TouchableOpacity
                  style={[styles.actionButton, styles.cancelButton]}
                  onPress={() =>
                    handleCancelCrewInvite(requestId, crew.crew_id)
                  }
                >
                  <Text style={styles.actionButtonText}>Cancel</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
      </View>
    </View>
  );

  const getAllRequests = () => {
    const allRequests = [];

    // Add received friend requests
    receivedFriendRequests.forEach((item) => {
      allRequests.push({
        ...item,
        type: "Friend Request",
        isReceived: true,
      });
    });

    // Add sent friend requests
    sentFriendRequests.forEach((item) => {
      allRequests.push({
        ...item,
        type: "Friend Request",
        isReceived: false,
      });
    });

    // Add received crew invites
    receivedCrewInvites.forEach((item) => {
      allRequests.push({
        ...item,
        type: "Crew Invite",
        isReceived: true,
      });
    });

    // Add sent crew invites
    sentCrewInvites.forEach((item) => {
      allRequests.push({
        ...item,
        type: "Crew Invite",
        isReceived: false,
      });
    });

    // Sort by creation date (newest first)
    return allRequests.sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at),
    );
  };

  const renderRequestItem = (item) => {
    if (item.user) {
      // Friend request
      const typeLabel = item.isReceived
        ? "Friend Request Received"
        : "Friend Request Sent";
      return renderUserItem(
        item.user,
        typeLabel,
        item.status,
        item.request_id,
        item.created_at,
      );
    } else if (item.receiver) {
      // Sent crew invite
      return renderCrewItem(
        item.crew,
        "Crew Invite Sent",
        item.status,
        item.request_id,
        item.created_at,
      );
    } else if (item.sender) {
      // Received crew invite
      return renderCrewItem(
        item.crew,
        "Crew Invite Received",
        item.status,
        item.request_id,
        item.created_at,
        item.sender,
      );
    }
    return null;
  };

  const allRequests = getAllRequests();

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading requests...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle-outline" size={60} color="#FF3B30" />
        <Text style={styles.errorTitle}>Failed to Load</Text>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={onRefresh}>
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (allRequests.length === 0) {
    return (
      <ScrollView
        style={styles.emptyStateContainer}
        contentContainerStyle={styles.emptyStateContainerStyle}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.emptyState}>
          <Ionicons name="mail-outline" size={48} color="#8E8E93" />
          <Text style={styles.emptyText}>No requests</Text>
          <Text style={styles.emptySubtext}>You're all caught up!</Text>
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top - 15 }]}>
      <ScrollView
        style={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.requestsContainer}>
          {allRequests.map((item) => renderRequestItem(item))}
        </View>
      </ScrollView>

      {/* Profile Popup */}
      <ProfilePopup
        visible={showProfilePopup}
        onClose={handleCloseProfilePopup}
        username={selectedProfileUsername}
        navigation={navigation}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  emptyStateContainer: {
    flex: 1,
  },
  emptyStateContainerStyle: {
    display: "flex",
    height: "100%",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: metrics.spacing.lg,
  },
  requestsContainer: {
    paddingTop: metrics.getRequestsPaddingTop(),
    paddingBottom: 100,
  },
  loadingText: {
    fontSize: metrics.fontSize.md,
    color: "#8E8E93",
    marginTop: metrics.spacing.md,
    fontFamily: getFont("regular"),
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: metrics.spacing.lg,
  },
  errorTitle: {
    fontSize: metrics.fontSize.xl,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginTop: metrics.spacing.md,
    marginBottom: metrics.spacing.sm,
    fontFamily: getFont("bold"),
  },
  errorText: {
    fontSize: metrics.fontSize.md,
    color: "#8E8E93",
    textAlign: "center",
    marginBottom: metrics.spacing.lg,
    fontFamily: getFont("regular"),
  },
  retryButton: {
    backgroundColor: "#007AFF",
    paddingVertical: metrics.spacing.sm,
    paddingHorizontal: metrics.spacing.lg,
    borderRadius: 8,
  },
  retryButtonText: {
    fontSize: metrics.fontSize.md,
    fontWeight: "600",
    color: "#FFFFFF",
    fontFamily: getFont("semibold"),
  },
  section: {
    marginBottom: metrics.spacing.lg,
    paddingHorizontal: metrics.spacing.md,
  },
  sectionTitle: {
    fontSize: metrics.fontSize.xl,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: metrics.spacing.md,
    fontFamily: getFont("bold"),
  },
  requestItem: {
    borderRadius: 12,
    padding: metrics.spacing.md,
    marginHorizontal: metrics.spacing.md,
    marginBottom: metrics.spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  userInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  userPhoto: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: metrics.spacing.sm,
  },
  userDetails: {
    flex: 1,
  },
  userName: {
    fontSize: metrics.fontSize.md,
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: 2,
    fontFamily: getFont("semibold"),
  },
  senderInfo: {
    fontSize: metrics.fontSize.sm,
    color: "#34C759",
    marginBottom: 2,
    fontFamily: getFont("medium"),
  },
  crewName: {
    fontSize: metrics.fontSize.lg,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 4,
    fontFamily: getFont("bold"),
  },
  userUsername: {
    fontSize: metrics.fontSize.sm,
    color: "#8E8E93",
    marginBottom: 4,
    fontFamily: getFont("regular"),
  },
  requestMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: metrics.spacing.sm,
  },
  requestType: {
    fontSize: metrics.fontSize.xs,
    color: "#007AFF",
    fontFamily: getFont("medium"),
  },
  requestDate: {
    fontSize: metrics.fontSize.xs,
    color: "#8E8E93",
    fontFamily: getFont("regular"),
  },
  requestActions: {
    alignItems: "flex-end",
    gap: metrics.spacing.sm,
  },
  statusBadge: {
    paddingHorizontal: metrics.spacing.sm,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: metrics.fontSize.xs,
    fontWeight: "600",
    color: "#FFFFFF",
    fontFamily: getFont("semibold"),
  },
  actionButtons: {
    flexDirection: "row",
    gap: metrics.spacing.sm,
  },
  actionButton: {
    paddingHorizontal: metrics.spacing.sm,
    paddingVertical: 6,
    borderRadius: 16,
    minWidth: 60,
    alignItems: "center",
  },
  acceptButton: {
    backgroundColor: "#34C759",
  },
  declineButton: {
    backgroundColor: "#FF3B30",
  },
  cancelButton: {
    backgroundColor: "#FF9500",
  },
  actionButtonText: {
    fontSize: metrics.fontSize.xs,
    fontWeight: "600",
    color: "#FFFFFF",
    fontFamily: getFont("semibold"),
  },
  emptyState: {
    height: "100%",
    alignItems: "center",
    paddingVertical: metrics.spacing.xl,
    justifyContent: "center",
    display: "flex",
  },
  emptyText: {
    fontSize: metrics.fontSize.md,
    color: "#8E8E93",
    marginTop: metrics.spacing.sm,
    fontFamily: getFont("regular"),
  },
  emptySubtext: {
    fontSize: metrics.fontSize.sm,
    color: "#8E8E93",
    marginTop: metrics.spacing.sm,
    fontFamily: getFont("regular"),
  },
});

export default RequestsList;

import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
  Alert,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getFont } from "../../components/FontProvider";
import apiService from "../../../utilities/apiService";
import { useAlert } from "../../components/alerts";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import metrics from "../../utilities/metrics";

const MessagesScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [profileData, setProfileData] = useState(null);

  const flatListRef = useRef(null);

  const { showError, showSuccess } = useAlert();

  // OTEL Tracing utility function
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
        latency_ms: Date.now() % 1000,
        user_id: userProfile?.username || null,
        attributes: {
          platform: Platform.OS,
          screen: "MessagesScreen",
          ...attributes,
        },
      };
      await apiService.social.tracing.sendTraceBatch([trace]);
    } catch (error) {
      console.warn("Failed to send trace:", error);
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
      "MessagesScreen Mount",
      "SocialScreen",
      "MessagesScreen",
      {},
      profileData,
    );

    fetchContacts();
  }, []);

  const fetchContacts = async (isRefresh = false) => {
    const startTime = Date.now();
    await sendTrace(
      "performance",
      "Fetch Message Contacts Start",
      "MessagesScreen",
      "MessagesScreen",
      {
        is_refresh: isRefresh,
        contacts_count: contacts.length,
      },
      profileData,
    );

    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const response = await apiService.social.messages.getMessageContacts();
      let contactsList = response?.contacts || [];
      setContacts(contactsList);

      await sendTrace(
        "performance",
        "Fetch Message Contacts Success",
        "MessagesScreen",
        "MessagesScreen",
        {
          is_refresh: isRefresh,
          contacts_loaded: contactsList.length,
          latency_ms: Date.now() - startTime,
        },
        profileData,
      );
    } catch (err) {
      console.error("❌ Failed to fetch contacts:", err);
      setError("Failed to load messages. Please try again.");
      showError("Error", "Failed to load messages. Please try again.");

      await sendTrace(
        "error",
        "Fetch Message Contacts Failed",
        "MessagesScreen",
        "MessagesScreen",
        {
          is_refresh: isRefresh,
          error_message: err.message,
          latency_ms: Date.now() - startTime,
        },
        profileData,
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = async () => {
    await sendTrace(
      "interaction",
      "Pull to Refresh Messages",
      "MessagesScreen",
      "MessagesScreen",
      {
        contacts_count: contacts.length,
      },
      profileData,
    );
    fetchContacts(true);
  };

  const handleContactPress = async (contact) => {
    await sendTrace(
      "interaction",
      "Message Contact Press",
      "MessagesScreen",
      "Message",
      {
        contact_username: contact.username,
        has_unread: contact.unread_count > 0,
        unread_count: contact.unread_count,
      },
      profileData,
    );

    // Navigate to the full page message screen
    navigation.navigate("Message", {
      message: contact,
    });
  };

  const handleMessageSent = (newMessage) => {
    // Refresh contacts to show any updates
    fetchContacts();
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return "";
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = (now - date) / (1000 * 60 * 60);
    if (diffInHours < 1) {
      const diffInMinutes = Math.floor((now - date) / (1000 * 60));
      return `${diffInMinutes}m ago`;
    } else if (diffInHours < 24) {
      return `${Math.floor(diffInHours)}h ago`;
    } else {
      const diffInDays = Math.floor(diffInHours / 24);
      return `${diffInDays}d ago`;
    }
  };

  const renderContactItem = ({ item: contact, index }) => {
    const isUnread =
      contact.unread_count > 0 ||
      (contact.latest_message &&
        !contact.latest_message.seen &&
        !contact.latest_message.is_from_me);
    return (
      <TouchableOpacity
        style={[
          styles.messageItem,
          isUnread && styles.unreadMessage,
          index === contacts.length - 1 && styles.lastMessage,
        ]}
        onPress={() => handleContactPress(contact)}
        activeOpacity={0.7}
      >
        {/* Avatar */}
        <View style={styles.avatarContainer}>
          {contact.profile_photo ? (
            <Image
              source={{ uri: contact.profile_photo }}
              style={styles.avatar}
            />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>
                {contact.username?.charAt(0)?.toUpperCase() || "?"}
              </Text>
            </View>
          )}
        </View>

        {/* Contact Content */}
        <View style={styles.messageContent}>
          <View style={styles.messageHeader}>
            <Text style={styles.senderName}>
              {contact.first_name && contact.last_name
                ? `${contact.first_name} ${contact.last_name}`
                : contact.username || "Unknown User"}
            </Text>
            <Text style={styles.timestamp}>
              {formatTimestamp(
                contact.latest_message?.created_at || contact.last_interaction,
              )}
            </Text>
          </View>

          <Text style={styles.messageText} numberOfLines={2}>
            {contact.latest_message?.content || "No messages yet"}
          </Text>
        </View>

        {/* Unread count badge */}
        {contact.unread_count > 0 && (
          <View
            style={{
              marginLeft: 8,
              backgroundColor: "#FF3B30",
              borderRadius: 10,
              paddingHorizontal: 6,
              paddingVertical: 2,
            }}
          >
            <Text
              style={{
                color: "#fff",
                fontSize: 12,
                fontWeight: "bold",
              }}
            >
              {contact.unread_count}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons
        name="mail-outline"
        size={80}
        color="rgba(255, 255, 255, 0.3)"
      />
      <Text style={styles.emptyTitle}>No Messages Yet</Text>
      <Text style={styles.emptySubtitle}>
        When you receive messages from other users, they'll appear here.
      </Text>
    </View>
  );

  const renderErrorState = () => (
    <View style={styles.errorContainer}>
      <Ionicons name="alert-circle-outline" size={80} color="#FF3B30" />
      <Text style={styles.errorTitle}>Failed to Load Messages</Text>
      <Text style={styles.errorText}>{error}</Text>
      <TouchableOpacity style={styles.retryButton} onPress={fetchContacts}>
        <Text style={styles.retryButtonText}>Try Again</Text>
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FFFFFF" />
        <Text style={styles.loadingText}>Loading messages...</Text>
      </View>
    );
  }

  if (error) {
    return renderErrorState();
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top - 20}]}>
      <FlatList
        ref={flatListRef}
        data={contacts}
        renderItem={renderContactItem}
        keyExtractor={(item) => item.user_id || item.username}
        contentContainerStyle={[
          styles.listContainer,
          { paddingTop: metrics.spacing.md },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#FFFFFF"
            colors={["#FFFFFF"]}
          />
        }
        ListEmptyComponent={renderEmptyState}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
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
  listContainer: {
    paddingHorizontal: 16,
    paddingVertical: metrics.spacing.sm,
    display: "flex",
    flexDirection: "column",
    gap: metrics.spacing.lg,
  },
  messageItem: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
  },
  lastMessage: {
    marginBottom: 0,
  },
  avatarContainer: {
    position: "relative",
    marginRight: 12,
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
  },
  avatarPlaceholder: {
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
  },
  unreadIndicator: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#FF3B30",
    borderWidth: 2,
    borderColor: "rgb(255, 0, 0)",
  },
  messageContent: {
    flex: 1,
  },
  messageHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  senderName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
    fontFamily: getFont("semibold"),
  },
  timestamp: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.6)",
    fontFamily: getFont("regular"),
  },
  messageText: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.8)",
    lineHeight: 20,
    fontFamily: getFont("regular"),
  },
  eventTag: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
    gap: 4,
  },
  eventText: {
    fontSize: 12,
    color: "#008d95",
    fontFamily: getFont("regular"),
  },
  reactionButton: {
    padding: 8,
    marginLeft: 8,
  },
  separator: {
    height: 1,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    marginVertical: 4,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
    gap: 16,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#FFFFFF",
    textAlign: "center",
    fontFamily: getFont("bold"),
  },
  emptySubtitle: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.6)",
    textAlign: "center",
    lineHeight: 24,
    fontFamily: getFont("regular"),
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
    gap: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
    textAlign: "center",
    fontFamily: getFont("bold"),
  },
  errorText: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.6)",
    textAlign: "center",
    lineHeight: 24,
    fontFamily: getFont("regular"),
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
});

export default MessagesScreen;

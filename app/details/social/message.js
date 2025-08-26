import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getFont } from "../../components/FontProvider";
import apiService from "../../../utilities/apiService";
import { useAlert } from "../../components/alerts";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import TransparentSafeAreaView from "../../components/screen/TransparentSafeAreaView";
import metrics from "../../utilities/metrics";

const { width, height: SCREEN_HEIGHT } = Dimensions.get("window");

const MessageScreen = ({ navigation, route }) => {
  const message = route?.params?.message;
  const insets = useSafeAreaInsets();

  const [conversation, setConversation] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const [fixedMessages, setFixedMessages] = useState([]);
  const [selectedFixedMessage, setSelectedFixedMessage] = useState(null);
  const [currentUserProfile, setCurrentUserProfile] = useState(null);
  const scrollViewRef = useRef(null);
  const { showError, showSuccess } = useAlert();

  useEffect(() => {
    if (message && message.username) {
      fetchConversation();
      fetchFixedMessages();
      fetchCurrentUserProfile();
    }
  }, [message]);

  const fetchConversation = async () => {
    if (!message?.username) return;
    try {
      setLoading(true);
      setError(null);
      const response = await apiService.social.messages.getConversation(
        message.username,
      );
      console.log("📱 Conversation data:", response);
      setConversation(response || []);
      // Mark unseen messages as seen
      if (response && Array.isArray(response)) {
        const unseenMessages = response.filter(
          (msg) => msg.sender === message.username && !msg.seen && msg.id, // ensure id exists
        );
        unseenMessages.forEach((msg) => {
          apiService.social.messages.markMessageAsSeen(msg.id).catch((err) => {
            console.error("Failed to mark message as seen:", err);
          });
        });
      }
      // Improved scroll timing
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: false });
      }, 50);
    } catch (err) {
      console.error("❌ Failed to fetch conversation:", err);
      setError("Failed to load conversation.");
    } finally {
      setLoading(false);
    }
  };

  const fetchFixedMessages = async () => {
    try {
      const response = await apiService.social.messages.getFixedMessages();
      setFixedMessages(response || []);
    } catch (err) {
      setFixedMessages([]);
    }
  };

  const fetchCurrentUserProfile = async () => {
    try {
      const response = await apiService.account.getUserProfileOverview();
      setCurrentUserProfile(response);
    } catch (err) {
      console.error("Failed to fetch current user profile:", err);
    }
  };

  const handleSendMessage = async () => {
    if (!selectedFixedMessage || !message?.username) return;
    try {
      setSending(true);
      const payload = {
        receiver_username: message.username,
        fixed_message_id: selectedFixedMessage.id,
      };
      // Optimistically add the message to the conversation
      const optimisticMsg = {
        id: `optimistic-${Date.now()}`,
        fixed_message: selectedFixedMessage.text,
        sender: "current_user", // This will be replaced by actual username from API
        receiver: message.username,
        created_at: new Date().toISOString(),
        seen: false,
        seen_at: null,
        reactions: [],
      };
      setConversation((prev) => [...prev, optimisticMsg]);

      // Scroll to bottom after adding message
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);

      await apiService.social.messages.sendMessage(payload);
      setSelectedFixedMessage(null);
      // Background refresh
      fetchConversation();
    } catch (err) {
      showError("Error", "Failed to send message. Please try again.");
      // Remove optimistic message on error
      setConversation((prev) =>
        prev.filter((msg) => !msg.id.startsWith("optimistic-")),
      );
    } finally {
      setSending(false);
    }
  };

  const handleFixedMessagePress = (msg) => {
    setSelectedFixedMessage(msg);
  };

  const handleEventPress = (eventId) => {
    if (eventId) {
      navigation.navigate("EventDetails", { eventId });
    }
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

  const renderMessage = (msg, index) => {
    const otherPersonUsername = message?.username;
    const isFromMe = msg.sender !== otherPersonUsername;

    // Debug logging for first few messages
    if (index < 3) {
      console.log(`📨 Message ${index}:`, {
        sender: msg.sender,
        receiver: msg.receiver,
        otherPersonUsername,
        isFromMe,
        content: msg.fixed_message,
      });
    }

    return (
      <View
        key={msg.id}
        style={[
          styles.messageContainer,
          isFromMe ? styles.messageRight : styles.messageLeft,
        ]}
      >
        {!isFromMe && (
          <Image
            source={{
              uri: message?.profile_photo || "https://via.placeholder.com/40",
            }}
            style={styles.messageAvatar}
          />
        )}
        <View
          style={[
            styles.messageBubble,
            isFromMe ? styles.messageBubbleRight : styles.messageBubbleLeft,
          ]}
        >
          {/* Event header photo if available */}
          {msg.event_header_image && (
            <TouchableOpacity
              style={styles.eventImageContainer}
              onPress={() => handleEventPress(msg.event_id)}
              activeOpacity={0.8}
            >
              <Image
                source={{ uri: msg.event_header_image }}
                style={styles.eventImage}
                resizeMode="cover"
              />
              {msg.event_id && (
                <View style={styles.eventNameOverlay}>
                  <Text style={styles.eventNameText}>Tap to view event</Text>
                </View>
              )}
            </TouchableOpacity>
          )}
          <View style={styles.messageContent}>
            <Text
              style={[
                styles.messageText,
                isFromMe ? styles.messageTextRight : styles.messageTextLeft,
              ]}
            >
              {msg.fixed_message}
            </Text>
            <Text style={styles.messageTime}>
              {formatTimestamp(msg.created_at)}
            </Text>
          </View>
        </View>
        {isFromMe &&
          (currentUserProfile?.profile_photo ? (
            <Image
              source={{
                uri: currentUserProfile.profile_photo,
              }}
              style={styles.messageAvatar}
            />
          ) : (
            <View style={styles.messageAvatar}>
              <Text style={styles.avatarText}>
                {currentUserProfile?.username?.charAt(0)?.toUpperCase() || "?"}
              </Text>
            </View>
          ))}
      </View>
    );
  };

  // Calculate fixed messages bar height
  const fixedMessagesBarHeight =
    fixedMessages.length > 0 ? (selectedFixedMessage ? 120 : 70) : 0;

  return (
    <TransparentSafeAreaView style={[styles.container]} edges={["top"]}>
      <View style={styles.container}>
        {/* Header */}
        <View
          style={[
            styles.header,
            { paddingTop: metrics.getHeaderPaddingTop(insets) }
          ]}
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <View style={styles.userInfo}>
              <Image
                source={{
                  uri:
                    message?.profile_photo || "https://via.placeholder.com/40",
                }}
                style={styles.headerAvatar}
              />
              <View style={styles.headerUserInfo}>
                <Text style={styles.headerUserName}>
                  {message?.first_name} {message?.last_name}
                </Text>
                <Text style={styles.headerUsername}>@{message?.username}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Content */}
        <KeyboardAvoidingView
          style={styles.content}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
        >
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#FFFFFF" />
              <Text style={styles.loadingText}>Loading conversation...</Text>
            </View>
          ) : error ? (
            <View style={styles.errorContainer}>
              <Ionicons name="alert-circle-outline" size={60} color="#FF3B30" />
              <Text style={styles.errorTitle}>Failed to Load</Text>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity
                style={styles.retryButton}
                onPress={fetchConversation}
              >
                <Text style={styles.retryButtonText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {/* Messages Container with proper layout */}
              <View
                style={[
                  styles.messagesWrapper,
                  {
                    paddingBottom: fixedMessagesBarHeight,
                  },
                ]}
              >
                <ScrollView
                  ref={scrollViewRef}
                  style={styles.messagesContainer}
                  contentContainerStyle={styles.messagesContent}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  maintainVisibleContentPosition={{
                    minIndexForVisible: 0,
                    autoscrollToTopThreshold: 10,
                  }}
                  onContentSizeChange={() => {
                    // Only auto-scroll if we're near the bottom
                    scrollViewRef.current?.scrollToEnd({
                      animated: true,
                    });
                  }}
                  onLayout={() => {
                    // Scroll to end on initial layout
                    setTimeout(() => {
                      scrollViewRef.current?.scrollToEnd({
                        animated: false,
                      });
                    }, 100);
                  }}
                >
                  {(conversation || [])
                    .slice()
                    .sort(
                      (a, b) => new Date(a.created_at) - new Date(b.created_at),
                    )
                    .map(renderMessage)}
                </ScrollView>
              </View>

              {/* Fixed Messages Bar - Fixed positioning */}
              {fixedMessages.length > 0 && (
                <View
                  style={[
                    styles.fixedMessagesBarContainer,
                    Platform.OS === "android" && { paddingBottom: insets.bottom || 16 }
                  ]}
                >
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.fixedMessagesBar}
                    style={styles.fixedMessagesScroll}
                    keyboardShouldPersistTaps="handled"
                  >
                    {fixedMessages.map((msg) => (
                      <TouchableOpacity
                        key={msg.id}
                        style={[
                          styles.fixedMessageBubble,
                          selectedFixedMessage?.id === msg.id && {
                            backgroundColor: "#008d95",
                            borderColor: "#008d95",
                          },
                        ]}
                        onPress={() => handleFixedMessagePress(msg)}
                      >
                        <Text style={styles.fixedMessageText}>{msg.text}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  {/* Send Button below the fixed messages */}
                  {selectedFixedMessage && (
                    <TouchableOpacity
                      style={styles.fullWidthSendButton}
                      onPress={handleSendMessage}
                      disabled={sending}
                    >
                      <Text style={styles.fullWidthSendButtonText}>
                        {sending
                          ? "Sending..."
                          : `Send: "${selectedFixedMessage.text}"`}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </>
          )}
        </KeyboardAvoidingView>
      </View>
    </TransparentSafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  headerContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "space-between",
    flexDirection: "row",
  },
  userInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  headerUserInfo: {
    alignItems: "flex-start",
  },
  headerUserName: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
  },
  headerUsername: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.7)",
    fontFamily: getFont("regular"),
  },
  content: {
    flex: 1,
    position: "relative",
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
  messagesWrapper: {
    flex: 1,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexGrow: 1,
    justifyContent: "flex-end",
  },
  messageContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginBottom: 16,
    gap: 8,
  },
  messageLeft: {
    justifyContent: "flex-start",
  },
  messageRight: {
    justifyContent: "flex-end",
  },
  messageAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  messageBubble: {
    maxWidth: "70%",
    borderRadius: 20,
  },
  messageBubbleLeft: {
    borderBottomLeftRadius: 4,
  },
  messageBubbleRight: {
    borderBottomRightRadius: 4,
  },
  messageContent: {
    flex: 1,
  },
  messageText: {
    fontSize: 16,
    color: "#FFFFFF",
    lineHeight: 22,
    fontFamily: getFont("regular"),
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginBottom: 4,
  },
  messageTextLeft: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderBottomLeftRadius: 4,
  },
  messageTextRight: {
    backgroundColor: "#008d95",
    borderBottomRightRadius: 4,
  },
  messageTime: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.6)",
    fontFamily: getFont("regular"),
    marginLeft: 12,
  },
  // Event image styles
  eventImageContainer: {
    marginBottom: 8,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  eventImage: {
    width: "100%",
    height: 120,
    borderRadius: 12,
  },
  eventNameOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  eventNameText: {
    fontSize: 12,
    color: "#FFFFFF",
    fontFamily: getFont("medium"),
    textAlign: "center",
  },
  fixedMessagesBarContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
    paddingTop: 8,
    marginBottom: 2,
    display: "flex",
    flexDirection: "column",
    gap: 12,
  },
  fixedMessagesBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 8,
  },
  fixedMessagesScroll: {
    maxHeight: 50,
  },
  fixedMessageBubble: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginRight: 6,
  },
  fixedMessageText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: getFont("medium"),
  },
  fullWidthSendButton: {
    width: "90%",
    backgroundColor: "#008d95",
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 30,
    marginHorizontal: "auto",
  },
  fullWidthSendButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
});

export default MessageScreen;

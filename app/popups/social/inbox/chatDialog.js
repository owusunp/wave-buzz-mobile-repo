import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ActivityIndicator,
  Dimensions,
  PanResponder,
  Animated,
  FlatList,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getFont } from "../../../components/FontProvider";
import apiService from "../../../../utilities/apiService";

const { width, height: SCREEN_HEIGHT } = Dimensions.get("window");

const ChatDialog = ({ visible, onClose, targetUser }) => {
  const [fixedMessages, setFixedMessages] = useState([]);
  const [conversation, setConversation] = useState([]);
  const [loading, setLoading] = useState(false);
  const [conversationLoading, setConversationLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [sending, setSending] = useState(false);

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
    if (visible && targetUser) {
      fetchFixedMessages();
      fetchConversation();
    }
  }, [visible, targetUser]);

  // Reset animation values when popup opens
  useEffect(() => {
    if (visible) {
      translateY.setValue(0);
      opacity.setValue(1);
    }
  }, [visible]);

  // Scroll to bottom when conversation updates
  useEffect(() => {
    if (conversation.length > 0 && scrollViewRef.current) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [conversation]);

  const fetchFixedMessages = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log("🔍 Fetching fixed messages");

      const response = await apiService.social.messages.getFixedMessages();
      console.log("✅ Fixed messages response:", response);
      setFixedMessages(response || []);
    } catch (err) {
      console.error("❌ Failed to fetch fixed messages:", err);
      setError("Failed to load messages.");
    } finally {
      setLoading(false);
    }
  };

  const fetchConversation = async () => {
    if (!targetUser?.username) return;

    try {
      setConversationLoading(true);
      console.log("🔍 Fetching conversation with:", targetUser.username);

      const response = await apiService.social.messages.getConversation(
        targetUser.username,
      );
      console.log("✅ Conversation response:", response);
      setConversation(response?.messages || []);
    } catch (err) {
      console.error("❌ Failed to fetch conversation:", err);
      // Don't set error for conversation, just log it
    } finally {
      setConversationLoading(false);
    }
  };

  const handleSendMessage = async (message) => {
    if (!message || !targetUser) return;

    try {
      setSending(true);
      console.log(
        "📤 Sending message:",
        message.text,
        "to:",
        targetUser.username,
      );

      const receiverUsername = targetUser.username;

      if (!receiverUsername) {
        console.error("❌ No username found for target user");
        return;
      }

      console.log("✅ Sending message with data:", {
        receiver_username: receiverUsername,
        fixed_message_id: message.id,
      });

      const response = await apiService.social.messages.sendMessage({
        receiver_username: receiverUsername,
        fixed_message_id: message.id,
      });

      console.log("✅ Message sent successfully:", response);

      // Refresh conversation after sending
      await fetchConversation();

      // Clear selected message
      setSelectedMessage(null);
    } catch (err) {
      console.error("❌ Failed to send message:", err);
      console.error("Error details:", err.response?.data || err.message);
    } finally {
      setSending(false);
    }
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

  const formatTime = (timestamp) => {
    if (!timestamp) return "";
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const renderMessage = ({ item: message }) => {
    const isOwnMessage = message.sender_username === targetUser?.username;

    return (
      <View
        style={[
          styles.messageContainer,
          isOwnMessage ? styles.ownMessage : styles.otherMessage,
        ]}
      >
        {!isOwnMessage && (
          <View style={styles.avatarContainer}>
            {targetUser?.profile_picture ? (
              <Image
                source={{ uri: targetUser.profile_picture }}
                style={styles.avatar}
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarText}>
                  {(targetUser?.first_name ||
                    targetUser?.username ||
                    "U")[0].toUpperCase()}
                </Text>
              </View>
            )}
          </View>
        )}
        <View
          style={[
            styles.messageBubble,
            isOwnMessage ? styles.ownBubble : styles.otherBubble,
          ]}
        >
          <Text
            style={[
              styles.messageText,
              isOwnMessage ? styles.ownMessageText : styles.otherMessageText,
            ]}
          >
            {message.content}
          </Text>
          <Text
            style={[
              styles.messageTime,
              isOwnMessage ? styles.ownMessageTime : styles.otherMessageTime,
            ]}
          >
            {formatTime(message.timestamp)}
          </Text>
        </View>
      </View>
    );
  };

  const renderQuickMessage = (message) => (
    <TouchableOpacity
      key={message.id}
      style={[
        styles.quickMessageOption,
        selectedMessage?.id === message.id && styles.quickMessageOptionSelected,
      ]}
      onPress={() => setSelectedMessage(message)}
      activeOpacity={0.7}
    >
      <Text style={styles.quickMessageText}>{message.text}</Text>
    </TouchableOpacity>
  );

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
            {/* Header with drag handle */}
            <View style={styles.header} {...panResponder.panHandlers}>
              <View style={styles.dragHandle} />
              <View style={styles.headerContent}>
                <View style={styles.userInfo}>
                  <Text style={styles.headerTitle}>
                    Chat with{" "}
                    {targetUser?.first_name || targetUser?.username || "User"}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={handleClose}
              >
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Conversation Messages */}
            <View style={styles.conversationContainer}>
              {conversationLoading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color="#FFFFFF" />
                  <Text style={styles.loadingText}>
                    Loading conversation...
                  </Text>
                </View>
              ) : conversation.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Ionicons
                    name="chatbubble-outline"
                    size={60}
                    color="rgba(255, 255, 255, 0.3)"
                  />
                  <Text style={styles.emptyText}>No messages yet</Text>
                  <Text style={styles.emptySubtext}>
                    Start the conversation below
                  </Text>
                </View>
              ) : (
                <FlatList
                  data={conversation}
                  renderItem={renderMessage}
                  keyExtractor={(item, index) => `${item.id || index}`}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.messagesList}
                  ref={scrollViewRef}
                />
              )}
            </View>

            {/* Quick Messages Row */}
            <View style={styles.quickMessagesContainer}>
              {loading ? (
                <View style={styles.quickMessagesLoading}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                </View>
              ) : error ? (
                <View style={styles.quickMessagesError}>
                  <Text style={styles.errorText}>
                    Failed to load quick messages
                  </Text>
                </View>
              ) : (
                <>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.quickMessagesContent}
                  >
                    {fixedMessages.map(renderQuickMessage)}
                  </ScrollView>

                  {/* Send Button */}
                  {selectedMessage && (
                    <TouchableOpacity
                      style={[
                        styles.sendButton,
                        sending && styles.sendButtonDisabled,
                      ]}
                      onPress={() => handleSendMessage(selectedMessage)}
                      disabled={sending}
                    >
                      {sending ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Ionicons name="send" size={16} color="#FFFFFF" />
                      )}
                    </TouchableOpacity>
                  )}
                </>
              )}
            </View>
          </Animated.View>
        </TouchableOpacity>
      </TouchableOpacity>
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
  userInfo: {
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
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
  conversationContainer: {
    flex: 1,
    paddingHorizontal: 16,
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
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
  },
  emptySubtext: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.7)",
    fontFamily: getFont("regular"),
  },
  messagesList: {
    paddingVertical: 16,
  },
  messageContainer: {
    flexDirection: "row",
    marginBottom: 16,
    alignItems: "flex-end",
  },
  ownMessage: {
    justifyContent: "flex-end",
  },
  otherMessage: {
    justifyContent: "flex-start",
  },
  avatarContainer: {
    marginRight: 8,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  avatarPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#008d95",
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
    maxWidth: width * 0.7,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 20,
  },
  ownBubble: {
    backgroundColor: "#008d95",
    borderBottomRightRadius: 8,
  },
  otherBubble: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderBottomLeftRadius: 8,
  },
  messageText: {
    fontSize: 16,
    fontFamily: getFont("regular"),
    marginBottom: 4,
  },
  ownMessageText: {
    color: "#FFFFFF",
  },
  otherMessageText: {
    color: "#FFFFFF",
  },
  messageTime: {
    fontSize: 12,
    fontFamily: getFont("regular"),
  },
  ownMessageTime: {
    color: "rgba(255, 255, 255, 0.7)",
    textAlign: "right",
  },
  otherMessageTime: {
    color: "rgba(255, 255, 255, 0.5)",
  },
  quickMessagesContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "rgba(0, 0, 0, 0.3)",
  },
  quickMessagesLoading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 8,
  },
  quickMessagesError: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 8,
  },
  quickMessagesContent: {
    flex: 1,
    paddingRight: 8,
  },
  quickMessageOption: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  quickMessageOptionSelected: {
    backgroundColor: "#008d95",
    borderColor: "#008d95",
  },
  quickMessageText: {
    fontSize: 14,
    color: "#FFFFFF",
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#008d95",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
  },
  sendButtonDisabled: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
  },
  errorText: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.7)",
    fontFamily: getFont("regular"),
  },
});

export default ChatDialog;

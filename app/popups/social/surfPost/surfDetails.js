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
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getFont } from "../../../components/FontProvider";
import apiService from "../../../../utilities/apiService";

const { width, height: SCREEN_HEIGHT } = Dimensions.get("window");

const SurfDetailsPopup = ({ visible, onClose, postId }) => {
  const [postData, setPostData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [voting, setVoting] = useState(false);

  // Animation for swipe to close/expand
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;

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
    if (visible && postId) {
      fetchPostDetails();
    }
  }, [visible, postId]);

  // Reset animation values when popup opens
  useEffect(() => {
    if (visible) {
      translateY.setValue(0);
      opacity.setValue(1);
    }
  }, [visible]);

  const fetchPostDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log("🔍 Fetching surf post details for ID:", postId);
      const data = await apiService.social.surf.getSurfPostDetails(postId);
      console.log("✅ Surf post details received:", data);
      setPostData(data.post_details);
    } catch (err) {
      console.error("❌ Failed to fetch surf post details:", err);
      setError("Failed to load post details.");
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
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

  const handleVote = async (voteValue) => {
    if (!postData || voting) return;

    try {
      setVoting(true);
      console.log("🔧 Voting on post:", { postId, voteValue });

      // Optimistically update the UI
      const updatedData = { ...postData };
      const currentVote = updatedData.current_user_vote?.vote_value || 0;
      const newVote = currentVote === voteValue ? 0 : voteValue;

      // Update vote counts
      if (currentVote === 1 && newVote === 0) {
        updatedData.tideup -= 1;
      } else if (currentVote === -1 && newVote === 0) {
        updatedData.tidedown -= 1;
      } else if (currentVote === 0 && newVote === 1) {
        updatedData.tideup += 1;
      } else if (currentVote === 0 && newVote === -1) {
        updatedData.tidedown += 1;
      } else if (currentVote === 1 && newVote === -1) {
        updatedData.tideup -= 1;
        updatedData.tidedown += 1;
      } else if (currentVote === -1 && newVote === 1) {
        updatedData.tidedown -= 1;
        updatedData.tideup += 1;
      }

      updatedData.score = updatedData.tideup - updatedData.tidedown;
      updatedData.current_user_vote = {
        has_voted: newVote !== 0,
        vote_value: newVote,
        vote_status:
          newVote === 1 ? "tideup" : newVote === -1 ? "tidedown" : null,
        voted_at: new Date().toISOString(),
      };

      setPostData(updatedData);

      // Make API call
      const response = await apiService.social.surf.voteOnPost(
        postId,
        voteValue,
      );
      console.log("✅ Vote recorded successfully:", response);
    } catch (error) {
      console.error("❌ Failed to vote:", error);
      // Revert optimistic update on error
      fetchPostDetails();
    } finally {
      setVoting(false);
    }
  };

  const renderVoteButtons = () => {
    if (!postData) return null;

    const currentVote = postData.current_user_vote?.vote_value || 0;
    const isTideUpActive = currentVote === 1;
    const isTideDownActive = currentVote === -1;

    return (
      <View style={styles.voteContainer}>
        <View style={styles.tideInfoRow}>
          <View style={styles.tideItem}>
            <TouchableOpacity
              style={[
                styles.tideButton,
                isTideUpActive && styles.tideButtonActive,
              ]}
              onPress={() => handleVote(1)}
              disabled={voting}
            >
              <Ionicons
                name="heart"
                size={20}
                color={isTideUpActive ? "#FF69B4" : "#FFFFFF"}
              />
            </TouchableOpacity>
          </View>
          <View style={styles.tideItem}>
            <Text style={styles.tideCount}>{postData.score}</Text>
          </View>
          <View style={styles.tideItem}>
            <TouchableOpacity
              style={[
                styles.tideButton,
                isTideDownActive && styles.tideButtonActive,
              ]}
              onPress={() => handleVote(-1)}
              disabled={voting}
            >
              <Ionicons
                name="heart-dislike"
                size={20}
                color={isTideDownActive ? "#FF69B4" : "#FFFFFF"}
              />
            </TouchableOpacity>
          </View>
        </View>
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
            {postData?.event?.header_photo && (
              <ImageBackground
                source={{
                  uri: postData.event.header_photo,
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
                <Text style={styles.title}>Surf Post</Text>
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
                  <Text style={styles.loadingText}>
                    Loading post details...
                  </Text>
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
                    onPress={fetchPostDetails}
                  >
                    <Text style={styles.retryButtonText}>Try Again</Text>
                  </TouchableOpacity>
                </View>
              ) : postData ? (
                <>
                  <ScrollView
                    style={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                  >
                    {/* User Info */}
                    <View style={styles.userSection}>
                      <Image
                        source={{
                          uri: postData.user?.profile_photo,
                        }}
                        style={styles.userPhoto}
                      />
                      <View style={styles.userInfo}>
                        <Text style={styles.userName}>
                          {postData.user?.first_name} {postData.user?.last_name}
                        </Text>
                        <Text style={styles.username}>
                          @{postData.user?.username}
                        </Text>
                        <Text style={styles.postDate}>
                          {formatDate(postData.created_at)}
                        </Text>
                      </View>
                    </View>

                    {/* Post Content */}
                    <View style={styles.contentSection}>
                      <Text style={styles.postContent}>{postData.content}</Text>
                    </View>
                  </ScrollView>

                  {/* Fixed Bottom Section */}
                  <View style={styles.bottomSection}>
                    {/* Event Title */}
                    {postData.event && (
                      <View style={styles.eventSection}>
                        <View style={styles.eventCard}>
                          <View style={styles.eventInfo}>
                            <Text style={styles.eventTitle} numberOfLines={1}>
                              {postData.event.title}
                            </Text>
                          </View>
                        </View>
                      </View>
                    )}

                    {/* Vote Buttons */}
                    {renderVoteButtons()}
                  </View>
                </>
              ) : null}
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
    paddingBottom: 20,
  },
  bottomSection: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "transparent",
    paddingTop: 16,
    paddingBottom: 20,
  },
  userSection: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 16,
  },
  userPhoto: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 4,
    fontFamily: getFont("bold"),
  },
  username: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.7)",
    marginBottom: 4,
    fontFamily: getFont("regular"),
  },
  postDate: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.5)",
    fontFamily: getFont("regular"),
  },
  contentSection: {
    marginBottom: 24,
    paddingHorizontal: 16,
  },
  postContent: {
    fontSize: 18,
    color: "#FFFFFF",
    lineHeight: 26,
    fontFamily: getFont("regular"),
  },
  eventSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 12,
    fontFamily: getFont("bold"),
    paddingHorizontal: 16,
  },
  eventCard: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 30,
    direction: "row",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginHorizontal: 16,
  },
  eventImage: {
    width: "100%",
    height: 120,
  },
  eventInfo: {
    padding: 16,
  },
  eventTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("semibold"),
  },
  eventDate: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.8)",
    marginBottom: 2,
    fontFamily: getFont("regular"),
  },
  eventVenue: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.6)",
    marginBottom: 4,
    fontFamily: getFont("regular"),
  },
  eventHost: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.6)",
    fontFamily: getFont("regular"),
  },
  metricsSection: {
    marginBottom: 24,
  },
  metricsContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 16,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 20,
    marginHorizontal: 16,
  },
  metricItem: {
    alignItems: "center",
  },
  metricNumber: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
  },
  metricLabel: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.7)",
    marginTop: 4,
    fontFamily: getFont("regular"),
  },
  voteContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 20,
    width: "100%",
  },
  voteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 30,
    gap: 8,
    width: "50%",
    borderWidth: 2,
  },
  tideUpButton: {
    backgroundColor: "transparent",
    borderColor: "#008d95",
    padding: 10,
  },
  tideDownButton: {
    backgroundColor: "transparent",
    borderColor: "#FF5722",
    padding: 10,
  },
  activeVoteButton: {
    backgroundColor: "#008d95",
    borderColor: "#008d95",
  },
  voteButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#008d95",
    fontFamily: getFont("semibold"),
  },
  activeVoteButtonText: {
    color: "#FFFFFF",
  },
  // New tide voting styles
  tideInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
    width: "100%",
  },
  tideItem: {
    alignItems: "center",
  },
  tideButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  tideButtonActive: {
    backgroundColor: "rgba(255, 105, 180, 0.3)",
  },
  tideCount: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
  },
});

export default SurfDetailsPopup;

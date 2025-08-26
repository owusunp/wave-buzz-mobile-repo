import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Image,
  Dimensions,
  ActivityIndicator,
} from "react-native";
import { getFont } from "../../FontProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import apiService from "../../../../utilities/apiService";
import { useAlert } from "../../alerts";

const { width: screenWidth } = Dimensions.get("window");

export default function Post({
  post,
  onViewEvent,
  onViewProfile,
  onPostPress,
  onPostDeleted,
  isLastPost = false,
}) {
  const { showError, showConfirmation } = useAlert();

  // Vote state
  const [voteStatus, setVoteStatus] = useState(null); // null, "tideup", "tidedown"
  const [voteCounts, setVoteCounts] = useState({
    score: post.score || 0,
    tideup: post.tideup || 0,
    tidedown: post.tidedown || 0,
  });

  // Like and bookmark state (for compatibility with existing code)
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [isBookmarked, setIsBookmarked] = useState(false);

  // Current user state
  const [currentUserProfile, setCurrentUserProfile] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Check user's vote status when component mounts
  useEffect(() => {
    const postId = post.surfId || post.id;
    console.log("🔍 Post component mounted with:", {
      postType: post.postType,
      surfId: post.surfId,
      postId: post.id,
      fallbackId: postId,
      fullPost: post,
    });
    if (post.postType === "surf_post" && postId) {
      checkUserVoteStatus();
    }
    fetchCurrentUserProfile();
  }, [post.surfId]);

  const fetchCurrentUserProfile = async () => {
    try {
      const response = await apiService.account.getUserProfileOverview();
      setCurrentUserProfile(response);
    } catch (error) {
      console.error("Failed to fetch current user profile:", error);
    }
  };

  const checkUserVoteStatus = async () => {
    const postId = post.surfId || post.id;
    try {
      const response = await apiService.social.surf.checkUserVote(postId);
      const voteData = response.vote_status;

      setVoteStatus(voteData.has_voted ? voteData.vote_status : null);
      setVoteCounts({
        score: voteData.post_score || 0,
        tideup: voteData.post_tideup || 0,
        tidedown: voteData.post_tidedown || 0,
      });
    } catch (error) {
      console.error("Failed to check vote status:", error);
      // Don't show error to user for this background check
    }
  };

  const handleVote = async (voteType) => {
    const postId = post.surfId || post.id;
    console.log("🔧 handleVote called with:", {
      voteType,
      surfId: post.surfId,
      postId: post.id,
      fallbackId: postId,
    });
    if (!postId) {
      console.log("❌ Vote blocked: No post ID available");
      return;
    }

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
      console.log("🚀 Making background API call for vote:", {
        voteType,
        postId,
      });

      let response;
      if (voteType === "tideup") {
        response = await apiService.social.surf.voteOnPost(postId, 1);
      } else if (voteType === "tidedown") {
        response = await apiService.social.surf.voteOnPost(postId, -1);
      }
      console.log("✅ Background API call completed:", response);
    } catch (error) {
      console.error("❌ Background vote failed:", error);
      // Revert UI state on error
      setVoteStatus(originalVoteStatus);
      setVoteCounts(originalVoteCounts);
      // Show error to user
      showError("Error", "Failed to vote. Please try again.");
    }
  };

  const handleDeletePost = async () => {
    const postId = post.surfId || post.id;
    if (!postId) {
      showError("Error", "Cannot delete post: No post ID available.");
      return;
    }

    showConfirmation(
      "Delete Post",
      "Are you sure you want to delete this surf post? This action cannot be undone.",
      async () => {
        try {
          setIsDeleting(true);
          console.log("🗑️ Deleting surf post:", postId);

          await apiService.social.surf.deleteSurfPost(postId);

          console.log("✅ Surf post deleted successfully");
          showError("Success", "Post deleted successfully.");

          // Notify parent component about the deletion for autorefresh
          if (onPostDeleted) {
            onPostDeleted(postId);
          }
        } catch (error) {
          console.error("❌ Failed to delete surf post:", error);
          showError("Error", "Failed to delete post. Please try again.");
        } finally {
          setIsDeleting(false);
        }
      },
    );
  };

  const isCurrentUserPost = () => {
    if (!currentUserProfile || !post.user) return false;

    // Compare usernames to determine if current user is the poster
    return currentUserProfile.username === post.user.username;
  };

  const handleLike = () => {
    setIsLiked(!isLiked);
    setLikeCount(isLiked ? likeCount - 1 : likeCount + 1);
  };

  const handleBookmark = () => {
    setIsBookmarked(!isBookmarked);
  };

  const handleViewEvent = () => {
    if (onViewEvent && post.eventId) {
      onViewEvent(post.eventId);
    }
  };

  const handleViewProfile = () => {
    if (onViewProfile && post.targetUserId) {
      onViewProfile(post.targetUserId);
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

  const getPostTypeIcon = () => {
    switch (post.postType) {
      case "friend_connection":
        return <Ionicons name="people" size={16} color="#008d95" />;
      case "event":
        return <Ionicons name="calendar" size={16} color="#FF9800" />;
      case "surf_post":
        return <Ionicons name="water" size={16} color="#008d95" />;
      case "activity":
        return <Ionicons name="trending-up" size={16} color="#2196F3" />;
      default:
        return <Ionicons name="ellipse" size={16} color="#8E8E93" />;
    }
  };

  const getPostTypeText = () => {
    switch (post.postType) {
      case "friend_connection":
        return "Friend Connection";
      case "event":
        return "Event";
      case "surf_post":
        return post.eventTitle ? `${post.eventTitle}` : "Surf";
      case "activity":
        return "Activity";
      default:
        return "Post";
    }
  };

  const getActionButton = () => {
    if (post.postType === "event" && post.eventId) {
      return (
        <TouchableOpacity style={styles.actionButton} onPress={handleViewEvent}>
          <Text style={styles.actionButtonText}>View</Text>
        </TouchableOpacity>
      );
    } else if (post.postType === "surf_post" && post.eventId) {
      return (
        <TouchableOpacity style={styles.actionButton} onPress={handleViewEvent}>
          <Text style={styles.actionButtonText}>View</Text>
        </TouchableOpacity>
      );
    } else if (post.postType === "friend_connection" && post.targetUserId) {
      return (
        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleViewProfile}
        >
          <Text style={styles.actionButtonText}>See {post.targetUsername}</Text>
        </TouchableOpacity>
      );
    }
    return null;
  };

  const renderLeftImage = () => {
    if (post.postType === "event" || post.postType === "surf_post") {
      return (
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: post.eventHeaderImage || post.image }}
            style={[styles.postImage, styles.eventImage]}
          />
          {/* Action Button */}
          <View style={styles.actionButtonContainer}>{getActionButton()}</View>
        </View>
      );
    } else if (post.postType === "friend_connection") {
      return (
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: post.targetUserAvatar || post.image }}
            style={[styles.postImage, styles.profileImage]}
          />
        </View>
      );
    } else {
      return (
        <View style={styles.imageContainer}>
          <Image source={{ uri: post.image }} style={styles.postImage} />
        </View>
      );
    }
  };

  const handlePostPress = () => {
    if (onPostPress && post.postType === "surf_post") {
      onPostPress(post);
    }
  };

  return (
    <TouchableOpacity
      style={[styles.container, !isLastPost && styles.containerWithBorder]}
      onPress={handlePostPress}
      activeOpacity={post.postType === "surf_post" ? 0.7 : 1}
      disabled={post.postType !== "surf_post"}
    >
      {/* Left Image */}
      {renderLeftImage()}

      {/* Right Content */}
      <View style={styles.contentContainer}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.userInfo}>
            <Image source={{ uri: post.userAvatar }} style={styles.avatar} />
            <View style={styles.userDetails}>
              <Text style={styles.username}>{post.username}</Text>
              <Text style={styles.timestamp}>
                {formatTimeAgo(post.timestamp)}
              </Text>
            </View>
          </View>
          <TouchableOpacity style={styles.moreButton}>
            <Ionicons name="ellipsis-horizontal" size={20} color="#8E8E93" />
          </TouchableOpacity>
        </View>
        {/* Post Type */}
        <View style={styles.postTypeContainer} numberOfLines={1}>
          <Text style={styles.postTypeText} numberOfLines={1}>
            {getPostTypeText()}
          </Text>
        </View>
        {/* Content */}
        <View style={styles.content}>
          <Text style={styles.postText}>{post.content}</Text>
        </View>
        {/* Tide Information for Surf Posts */}
        {post.postType === "surf_post" && (
          <View style={styles.tideInfo}>
            <View style={styles.tideInfoRow}>
              <View style={styles.tideItem}>
                <TouchableOpacity
                  style={[
                    styles.tideButton,
                    voteStatus === "tideup" && styles.tideButtonActive,
                  ]}
                  onPress={() => {
                    console.log("🎯 Tideup button pressed!");
                    handleVote("tideup");
                  }}
                >
                  <Ionicons
                    name="heart"
                    size={20}
                    color={voteStatus === "tideup" ? "#FF69B4" : "#FFFFFF"}
                  />
                </TouchableOpacity>
              </View>
              <View style={styles.tideItem}>
                <Text style={styles.tideCount}>{voteCounts.score}</Text>
              </View>
              <View style={styles.tideItem}>
                <TouchableOpacity
                  style={[
                    styles.tideButton,
                    voteStatus === "tidedown" && styles.tideButtonActive,
                  ]}
                  onPress={() => {
                    console.log("🎯 Tidedown button pressed!");
                    handleVote("tidedown");
                  }}
                >
                  <Ionicons
                    name="heart-dislike"
                    size={20}
                    color={voteStatus === "tidedown" ? "#FF69B4" : "#FFFFFF"}
                  />
                </TouchableOpacity>
              </View>
              {/* Delete button - only show if current user is the poster */}
              {isCurrentUserPost() && (
                <View style={styles.tideItem}>
                  <TouchableOpacity
                    style={[styles.tideButton, styles.deleteButton]}
                    onPress={handleDeletePost}
                    disabled={isDeleting}
                  >
                    {isDeleting ? (
                      <ActivityIndicator size={16} color="#FF3B30" />
                    ) : (
                      <Ionicons
                        name="trash-outline"
                        size={20}
                        color="#FF3B30"
                      />
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    flexDirection: "row",
  },
  containerWithBorder: {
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
  actionButtonContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  postImage: {
    width: 90,
    height: 90,
    resizeMode: "cover",
  },
  contentContainer: {
    flex: 1,
  },
  header: {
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
  userDetails: {
    flex: 1,
  },
  username: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
  },
  timestamp: {
    fontSize: 12,
    color: "#8E8E93",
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
    color: "#8E8E93",
    marginLeft: 4,
    fontFamily: getFont("regular"),
  },
  content: {
    marginBottom: 12,
  },
  postText: {
    fontSize: 16,
    color: "#FFFFFF",
    lineHeight: 18,
    fontFamily: getFont("regular"),
  },
  actionButton: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignSelf: "flex-start",
    marginBottom: 12,
  },
  actionButtonText: {
    fontSize: 14,
    color: "#FFFFFF",
    fontWeight: "600",
    fontFamily: getFont("bold"),
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  leftActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  actionText: {
    fontSize: 12,
    color: "#8E8E93",
    marginLeft: 4,
    fontFamily: getFont("regular"),
  },
  likedText: {
    color: "#FF3B30",
  },
  eventImage: {
    borderRadius: 10,
  },
  profileImage: {
    borderRadius: 45,
  },
  eventInfo: {
    marginBottom: 12,
    padding: 12,
    backgroundColor: "rgba(255, 152, 0, 0.1)",
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: "#FF9800",
  },
  eventHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  eventTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
    marginLeft: 6,
    fontFamily: getFont("semiBold"),
  },
  eventDate: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.7)",
    marginLeft: 20,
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
    color: "#FFFFFF",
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
  deleteButton: {
    backgroundColor: "rgba(255, 59, 48, 0.1)",
    borderColor: "rgba(255, 59, 48, 0.3)",
  },
});

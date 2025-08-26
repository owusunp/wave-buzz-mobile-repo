import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Image,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { getFont } from "../../components/FontProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import apiService from "../../../utilities/apiService";
const { width: screenWidth } = Dimensions.get("window");

const MySurfPostsScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);

  // Fetch user's surf posts with pagination
  const {
    data: surfPostsData,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["mySurfPosts"],
    queryFn: async () => {
      console.log("🔄 Fetching my surf posts from API...");
      const data = await apiService.social.surf.getMySurfPosts();
      console.log("✅ My surf posts received:", {
        hasData: !!data,
        postsCount: data?.posts?.length || 0,
        pagination: data?.pagination,
        fullData: data,
      });
      return data;
    },
    staleTime: 2 * 60 * 1000, // Consider data fresh for 2 minutes
    gcTime: 5 * 60 * 1000, // Keep in cache for 5 minutes
    refetchOnMount: "stale",
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    retry: 2,
  });

  // Handle pull-to-refresh
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  // Format date for display
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  // Format time for display
  const formatTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  // Format time ago for display (matching post.js)
  const formatTimeAgo = (timestamp) => {
    const now = new Date();
    const postTime = new Date(timestamp);
    const diffInMinutes = Math.floor((now - postTime) / (1000 * 60));

    if (diffInMinutes < 1) return "Just now";
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    return `${Math.floor(diffInMinutes / 1440)}d ago`;
  };

  // Render individual surf post
  const renderSurfPost = ({ item }) => {
    const {
      post_id,
      content,
      created_at,
      tideup,
      tidedown,
      score,
      event,
      user,
    } = item;

    return (
      <TouchableOpacity
        style={[styles.postContainer, styles.containerWithBorder]}
        activeOpacity={0.7}
      >
        {/* Left Image */}
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: event?.header_photo }}
            style={[styles.postImage, styles.eventImage]}
            defaultSource={require("../../../assets/public/logo/logo.png")}
          />
          {/* Action Button */}
          <View style={styles.actionButtonContainer}>
            <TouchableOpacity style={styles.actionButton}>
              <Text style={styles.actionButtonText}>View</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Right Content */}
        <View style={styles.contentContainer}>
          {/* Header */}
          <View style={styles.postHeader}>
            <View style={styles.userInfo}>
              <Image
                source={{ uri: user?.profile_photo }}
                style={styles.avatar}
                defaultSource={require("../../../assets/public/logo/logo.png")}
              />
              <View style={styles.userDetails}>
                <Text style={styles.username}>
                  {user?.first_name} {user?.last_name}
                </Text>
                <Text style={styles.timestamp}>
                  {formatTimeAgo(created_at)}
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
              {event?.title || "Surf"}
            </Text>
          </View>

          {/* Content */}
          <View style={styles.content}>
            <Text style={styles.postText}>{content}</Text>
          </View>

          {/* Tide Information */}
          <View style={styles.tideInfo}>
            <View style={styles.tideInfoRow}>
              <View style={styles.tideItem}>
                <TouchableOpacity style={styles.tideButton}>
                  <Ionicons name="heart" size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
              <View style={styles.tideItem}>
                <Text style={styles.tideCount}>{score}</Text>
              </View>
              <View style={styles.tideItem}>
                <TouchableOpacity style={styles.tideButton}>
                  <Ionicons name="heart-dislike" size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // Render empty state
  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="chatbox-ellipses-outline" size={80} color="#666" />
      <Text style={styles.emptyTitle}>No Surf Posts Yet</Text>
      <Text style={styles.emptySubtitle}>
        Your surf posts will appear here when you create them.
      </Text>
    </View>
  );

  // Render loading state
  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Surf Posts</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#008d95" />
          <Text style={styles.loadingText}>Loading your surf posts...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Render error state
  if (error) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Surf Posts</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={60} color="#F44336" />
          <Text style={styles.errorText}>
            {error?.message || "Failed to load surf posts"}
          </Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => refetch()}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          Platform.OS === "android" && { paddingTop: insets.top + 20 || 24 }
        ]}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Surfs</Text>
        <View style={styles.placeholder} />
      </View>

      {/* Content */}
      <FlatList
        data={surfPostsData?.posts || []}
        renderItem={renderSurfPost}
        keyExtractor={(item) => item.post_id}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing || isFetching}
            onRefresh={onRefresh}
            tintColor="#008d95"
            colors={["#008d95"]}
          />
        }
        ListEmptyComponent={renderEmptyState}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    textAlign: "center",
  },
  placeholder: {
    width: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#fff",
    fontFamily: getFont("regular"),
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  errorText: {
    fontSize: 18,
    color: "#F44336",
    textAlign: "center",
    marginVertical: 16,
    fontFamily: getFont("regular"),
  },
  retryButton: {
    backgroundColor: "#008d95",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
  },
  retryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  listContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    marginTop: 16,
    fontFamily: getFont("bold"),
  },
  emptySubtitle: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    marginTop: 8,
    fontFamily: getFont("regular"),
  },
  // Post styles matching post.js exactly
  postContainer: {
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
  eventImage: {
    borderRadius: 10,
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
});

export default MySurfPostsScreen;

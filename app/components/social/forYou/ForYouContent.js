import React, { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  FlatList,
  RefreshControl,
  View,
  ActivityIndicator,
  Text,
  TextInput,
  TouchableOpacity,
  Platform,
  Dimensions,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Post from "./post";
import SurfDetailsPopup from "../../../popups/social/surfPost/surfDetails";
import apiService from "../../../../utilities/apiService";
import { Ionicons } from "@expo/vector-icons";
import { getFont } from "../../FontProvider";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

const ForYouContent = ({ navigation, onRefetch, postId: propPostId }) => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [pagination, setPagination] = useState({
    current_page: 1,
    has_next: false,
  });
  const [lastRefreshTime, setLastRefreshTime] = useState(null);
  const [showNewPostsIndicator, setShowNewPostsIndicator] = useState(false);

  // Surf Details Popup state
  const [showSurfDetails, setShowSurfDetails] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState(null);

  // Calculate dynamic search margin for Android
  const getSearchMarginTop = () => {
    if (Platform.OS === "android") {
      if (SCREEN_HEIGHT < 700) {
        return 50; // Smaller screens
      } else if (SCREEN_HEIGHT < 800) {
        return 25; // Medium screens
      } else {
        return 40; // Larger screens
      }
    }
    return 25; // iOS remains unchanged
  };

  // AsyncStorage keys
  const STORAGE_KEYS = {
    SURF_POSTS: "surf_posts_cache",
    PAGINATION: "surf_posts_pagination",
    LAST_REFRESH: "surf_posts_last_refresh",
  };

  // Cache management functions
  const saveToCache = async (posts, pagination) => {
    try {
      const cacheData = {
        posts,
        pagination,
        timestamp: Date.now(),
      };
      await AsyncStorage.setItem(
        STORAGE_KEYS.SURF_POSTS,
        JSON.stringify(cacheData),
      );
      await AsyncStorage.setItem(
        STORAGE_KEYS.PAGINATION,
        JSON.stringify(pagination),
      );
      await AsyncStorage.setItem(
        STORAGE_KEYS.LAST_REFRESH,
        Date.now().toString(),
      );
      console.log("💾 Data saved to cache");
    } catch (error) {
      console.error("❌ Failed to save to cache:", error);
    }
  };

  const loadFromCache = async () => {
    try {
      const cachedData = await AsyncStorage.getItem(STORAGE_KEYS.SURF_POSTS);
      const cachedPagination = await AsyncStorage.getItem(
        STORAGE_KEYS.PAGINATION,
      );
      const lastRefresh = await AsyncStorage.getItem(STORAGE_KEYS.LAST_REFRESH);

      if (cachedData && cachedPagination) {
        const parsedData = JSON.parse(cachedData);
        const parsedPagination = JSON.parse(cachedPagination);

        console.log("📱 Loading from cache:", {
          postsCount: parsedData.posts?.length,
          timestamp: parsedData.timestamp,
          age: Date.now() - parsedData.timestamp,
        });

        setPosts(parsedData.posts || []);
        setPagination(parsedPagination);
        setLastRefreshTime(parsedData.timestamp);
        return true;
      }
      return false;
    } catch (error) {
      console.error("❌ Failed to load from cache:", error);
      return false;
    }
  };

  const clearCache = async () => {
    try {
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.SURF_POSTS,
        STORAGE_KEYS.PAGINATION,
        STORAGE_KEYS.LAST_REFRESH,
      ]);
      console.log("🗑️ Cache cleared");
    } catch (error) {
      console.error("❌ Failed to clear cache:", error);
    }
  };

  // Expose refresh function to parent component
  const refreshPosts = async () => {
    console.log("🔄 Background refresh triggered");
    await fetchPosts(1, true, true);
  };

  // Make refresh function available to parent
  React.useImperativeHandle(onRefetch, () => ({
    refresh: refreshPosts,
    clearCache: clearCache,
  }));

  // Fetch surf posts with caching
  const fetchPosts = async (
    page = 1,
    isRefresh = false,
    isBackground = false,
  ) => {
    try {
      setError(null);

      // Only show loading for initial load or manual refresh
      if (page === 1 && !isBackground) {
        setLoading(true);
      }

      const response = await apiService.social.surf.getSurfPosts(page, 20);

      console.log("📦 API response structure:", {
        hasPosts: !!response.posts,
        postsLength: response.posts?.length,
        firstPost: response.posts?.[0],
        fullResponse: response,
        isBackground,
      });

      const newPagination = {
        current_page: response.pagination?.current_page || 1,
        has_next: response.pagination?.has_next || false,
      };

      let updatedPosts;
      if (isRefresh || page === 1) {
        updatedPosts = (response.posts || []).map(transformPost);
        setPosts(updatedPosts);
        setAllPosts(updatedPosts); // Store all posts for search
      } else {
        const newPosts = (response.posts || []).map(transformPost);
        updatedPosts = [...posts, ...newPosts];
        setPosts(updatedPosts);
        setAllPosts(updatedPosts); // Update all posts for search
      }

      setPagination(newPagination);
      setLastRefreshTime(Date.now());

      // Save to cache
      await saveToCache(updatedPosts, newPagination);

      // If this was a background refresh and we have new data, show a subtle indicator
      if (isBackground && response.posts?.length > 0) {
        console.log("🔄 Background refresh completed with new data");

        // Check if we have new posts (posts that weren't in the cache)
        const currentPostIds = new Set(posts.map((post) => post.id));
        const newPosts = response.posts.filter(
          (post) => !currentPostIds.has(post.post_id),
        );

        if (newPosts.length > 0) {
          console.log(`🆕 Found ${newPosts.length} new posts`);
          // Smoothly update the posts list by prepending new posts
          const transformedNewPosts = newPosts.map(transformPost);
          setPosts((prevPosts) => [...transformedNewPosts, ...prevPosts]);

          // Show indicator for new posts
          setShowNewPostsIndicator(true);
          setTimeout(() => {
            setShowNewPostsIndicator(false);
          }, 3000);
        }
      }
    } catch (err) {
      console.error("Failed to fetch surf posts:", err);
      if (!isBackground) {
        setError("Failed to load posts");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Load more posts
  const loadMorePosts = () => {
    if (pagination.has_next && !loading) {
      fetchPosts(pagination.current_page + 1);
    }
  };

  // Initial load with cache
  useEffect(() => {
    const initializePosts = async () => {
      console.log("🚀 Initializing posts...");

      // Clear old cache to ensure fresh data structure
      await clearCache();

      // Try to load from cache first
      const cacheLoaded = await loadFromCache();

      if (cacheLoaded) {
        console.log("✅ Loaded from cache, fetching fresh data in background");
        // Load fresh data in background
        fetchPosts(1, true, true);
      } else {
        console.log("❌ No cache found, loading fresh data");
        // No cache, load fresh data
        fetchPosts(1, true, false);
      }
    };

    initializePosts();
  }, []);

  // Background refresh timer
  useEffect(() => {
    const backgroundRefreshInterval = setInterval(
      () => {
        if (posts.length > 0) {
          console.log("🔄 Scheduled background refresh");
          fetchPosts(1, true, true);
        }
      },
      5 * 60 * 1000,
    ); // Refresh every 5 minutes

    return () => clearInterval(backgroundRefreshInterval);
  }, [posts.length]);

  // Cleanup search timeout on unmount
  useEffect(() => {
    return () => {
      if (searchTimeout) {
        clearTimeout(searchTimeout);
      }
    };
  }, [searchTimeout]);

  // Refresh posts
  const onRefresh = async () => {
    setRefreshing(true);
    await fetchPosts(1, true, false);
  };

  // Transform API data to match Post component expectations
  const transformPost = (apiPost) => {
    console.log("🔍 Transforming post data:", apiPost);
    return {
      id: apiPost.post_id,
      surfId: apiPost.post_id, // Add surfId for voting functionality
      username: apiPost.user?.first_name || apiPost.user?.username || "Unknown",
      userAvatar: apiPost.user?.profile_photo,
      timestamp: new Date(apiPost.created_at),
      content: apiPost.content,
      image: apiPost.event?.header_photo,
      eventHeaderImage: apiPost.event?.header_photo,
      postType: "surf_post", // New post type for surf posts
      eventId: apiPost.event?.event_id,
      eventTitle: apiPost.event?.title,
      eventDate: apiPost.event?.date,
      tideup: apiPost.tideup,
      tidedown: apiPost.tidedown,
      score: apiPost.score,
      user: apiPost.user,
      event: apiPost.event,
    };
  };

  const flatListRef = useRef(null);
  const [highlightedPostId, setHighlightedPostId] = useState(null);

  // Get postId from navigation params if available
  let navPostId = null;
  if (navigation && navigation.getParam) {
    navPostId = navigation.getParam("postId");
  } else if (navigation && navigation.state && navigation.state.params) {
    navPostId = navigation.state.params.postId;
  } else if (navigation && navigation.route && navigation.route.params) {
    navPostId = navigation.route.params.postId;
  }
  const postId = propPostId || navPostId;

  // Scroll to postId if provided
  useEffect(() => {
    if (!postId || !posts.length) return;
    const index = posts.findIndex((p) => p.id === postId);
    if (index !== -1 && flatListRef.current) {
      flatListRef.current.scrollToIndex({ index, animated: true });
      setHighlightedPostId(postId);
      setTimeout(() => setHighlightedPostId(null), 2000);
    } else if (pagination.has_next && !loading) {
      // If not found and more pages, load more
      fetchPosts(pagination.current_page + 1);
    }
  }, [postId, posts]);

  const renderPost = ({ item, index }) => {
    return (
      <View
        style={
          highlightedPostId === item.id
            ? {
                borderWidth: 2,
                borderColor: "#008d95",
                borderRadius: 16,
              }
            : undefined
        }
      >
        <Post
          post={item}
          onViewEvent={handleViewEvent}
          onViewProfile={handleViewProfile}
          onPostPress={handlePostPress}
          onPostDeleted={handlePostDeleted}
          isLastPost={index === posts.length - 1}
        />
      </View>
    );
  };

  const handleViewEvent = (eventId) => {
    console.log("Viewing event:", eventId);
    if (navigation) {
      navigation.navigate("EventDetails", { eventId });
    }
  };

  const handleViewProfile = (userId) => {
    console.log("Viewing profile:", userId);
    if (navigation) {
      navigation.navigate("UserProfile", { userId });
    }
  };

  const handlePostPress = (post) => {
    if (post.postType === "surf_post") {
      console.log("Opening surf post details for:", post.id);
      setSelectedPostId(post.id);
      setShowSurfDetails(true);
    }
  };

  const handlePostDeleted = (deletedPostId) => {
    console.log("🗑️ Post deleted, refreshing posts list:", deletedPostId);
    // Remove the deleted post from both current and all posts state
    setPosts((prevPosts) =>
      prevPosts.filter((post) => post.id !== deletedPostId),
    );
    setAllPosts((prevAllPosts) =>
      prevAllPosts.filter((post) => post.id !== deletedPostId),
    );
    // Trigger a refresh to get updated data from server
    fetchPosts(1, true);
  };

  // Debounced search function
  const [searchTimeout, setSearchTimeout] = useState(null);
  const [allPosts, setAllPosts] = useState([]); // Store all posts for filtering

  const handleSearch = (query = searchQuery) => {
    if (!query.trim()) {
      // If search is empty, show all posts
      setPosts(allPosts);
      return;
    }

    setSearching(true);

    // Client-side search implementation
    const filteredPosts = allPosts.filter(
      (post) =>
        post.content.toLowerCase().includes(query.toLowerCase()) ||
        post.eventTitle?.toLowerCase().includes(query.toLowerCase()) ||
        post.username.toLowerCase().includes(query.toLowerCase()),
    );

    console.log("🔍 Search results:", {
      query: query,
      resultsCount: filteredPosts.length,
      totalPosts: allPosts.length,
    });

    setPosts(filteredPosts);
    setSearching(false);
  };

  // Auto-search with debouncing
  const handleSearchInputChange = (text) => {
    setSearchQuery(text);

    // Clear existing timeout
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }

    // Set new timeout for debounced search
    const newTimeout = setTimeout(() => {
      handleSearch(text);
    }, 500); // 500ms delay

    setSearchTimeout(newTimeout);
  };

  const clearSearch = () => {
    setSearchQuery("");
    // Clear search timeout
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }
    // Show all posts
    setPosts(allPosts);
  };

  const renderLoadingFooter = () => {
    if (!pagination.has_next) return null;
    return (
      <View style={styles.loadingFooter}>
        <ActivityIndicator size="small" color="#FFFFFF" />
        <Text style={styles.loadingFooterText}>Loading more posts...</Text>
      </View>
    );
  };

  const renderEmptyState = () => {
    if (loading) return null;

    // Show different message for search results
    if (searchQuery.trim()) {
      return (
        <View style={styles.emptyState}>
          <Ionicons name="search" size={48} color="rgba(255, 255, 255, 0.3)" />
          <Text style={styles.emptyTitle}>No Results Found</Text>
          <Text style={styles.emptyText}>
            No posts found for "{searchQuery}". Try different keywords or check
            your spelling.
          </Text>
          <TouchableOpacity
            style={styles.clearSearchButton}
            onPress={clearSearch}
          >
            <Text style={styles.clearSearchButtonText}>Clear Search</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyTitle}>No Posts Yet</Text>
        <Text style={styles.emptyText}>
          Be the first to share your experience! Create a surf post to get
          started.
        </Text>
      </View>
    );
  };

  const renderSearchBar = () => (
    <View style={[styles.searchContainer, { marginTop: getSearchMarginTop() }]}>
      <View style={styles.searchBar}>
        <Ionicons
          name="search"
          size={20}
          color="#8E8E93"
          style={styles.searchIcon}
        />
        <TextInput
          style={[styles.searchInput, { fontFamily: getFont("regular") }]}
          placeholder="Search posts, events, or users..."
          placeholderTextColor="#8E8E93"
          value={searchQuery}
          onChangeText={handleSearchInputChange}
          returnKeyType="search"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            onPress={() => {
              setSearchQuery("");
              // Clear search immediately
              if (searchTimeout) {
                clearTimeout(searchTimeout);
              }
              setPosts(allPosts);
            }}
            style={styles.clearButton}
          >
            <Ionicons name="close-circle" size={20} color="#8E8E93" />
          </TouchableOpacity>
        )}
      </View>
      {searching && (
        <View style={styles.searchingIndicator}>
          <ActivityIndicator size="small" color="#008d95" />
          <Text style={styles.searchingText}>Searching...</Text>
        </View>
      )}
    </View>
  );

  const renderNewPostsIndicator = () => {
    if (!showNewPostsIndicator) return null;

    return (
      <View style={styles.newPostsIndicator}>
        <Ionicons name="refresh" size={16} color="#008d95" />
        <Text style={styles.newPostsText}>New posts available</Text>
      </View>
    );
  };

  const renderErrorState = () => {
    if (!error) return null;

    return (
      <View style={styles.errorState}>
        <Text style={styles.errorTitle}>Failed to Load Posts</Text>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  };

  if (loading && posts.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FFFFFF" />
        <Text style={styles.loadingText}>Loading posts...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Fixed Search Bar */}
      {renderSearchBar()}

      {/* New Posts Indicator */}
      {renderNewPostsIndicator()}

      {/* Scrollable Content */}
      <FlatList
        ref={flatListRef}
        data={posts}
        renderItem={renderPost}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.postsContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#FFFFFF"
            colors={["#FFFFFF"]}
          />
        }
        onEndReached={loadMorePosts}
        onEndReachedThreshold={0.1}
        ListFooterComponent={renderLoadingFooter}
        ListEmptyComponent={renderEmptyState}
        ListHeaderComponent={renderErrorState}
        getItemLayout={(data, index) => ({
          length: 180,
          offset: 180 * index,
          index,
        })}
      />

      {/* Surf Details Popup */}
      <SurfDetailsPopup
        visible={showSurfDetails}
        onClose={() => setShowSurfDetails(false)}
        postId={selectedPostId}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: "relative",
  },
  postsContainer: {
    flexGrow: 1,
    paddingBottom: 80, // Reduced from 120 to allow content closer to bottom
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    color: "#FFFFFF",
    fontSize: 16,
    marginTop: 16,
  },
  loadingFooter: {
    paddingVertical: 20,
    alignItems: "center",
  },
  loadingFooterText: {
    color: "#FFFFFF",
    fontSize: 14,
    marginTop: 8,
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
    paddingVertical: 60,
  },
  emptyTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 8,
  },
  emptyText: {
    color: "rgba(255, 255, 255, 0.7)",
    fontSize: 16,
    textAlign: "center",
    lineHeight: 24,
  },
  clearSearchButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: "rgba(0, 141, 149, 0.2)",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(0, 141, 149, 0.3)",
  },
  clearSearchButtonText: {
    color: "#008d95",
    fontSize: 14,
    fontWeight: "600",
    fontFamily: getFont("semiBold"),
  },
  errorState: {
    padding: 20,
    alignItems: "center",
  },
  errorTitle: {
    color: "#FF6B6B",
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 8,
  },
  errorText: {
    color: "rgba(255, 255, 255, 0.7)",
    fontSize: 14,
    textAlign: "center",
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  searchBar: {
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
    fontFamily: getFont("regular"),
    paddingVertical: 8,
  },
  clearButton: {
    marginLeft: 8,
    padding: 4,
  },
  searchingIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    gap: 8,
  },
  searchingText: {
    color: "rgba(255, 255, 255, 0.7)",
    fontSize: 14,
    fontFamily: getFont("regular"),
  },
  newPostsIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(76, 175, 80, 0.2)",
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(76, 175, 80, 0.3)",
  },
  newPostsText: {
    color: "#008d95",
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 6,
    fontFamily: getFont("semiBold"),
  },
});

export default ForYouContent;

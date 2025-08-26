import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  Image,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Platform,
  Dimensions,
} from "react-native";
import { Ionicons, SimpleLineIcons } from "@expo/vector-icons";
import apiService from "../../../../utilities/apiService";
import { getFont } from "../../FontProvider";
import ProfilePopup from "../../../popups/profile/profile";
import FriendCard from "../reusable/friendCard";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import metrics from "../../../utilities/metrics";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

const FriendsList = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [friends, setFriends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [backgroundRefreshing, setBackgroundRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [profilePopupVisible, setProfilePopupVisible] = useState(false);
  const [selectedUsername, setSelectedUsername] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState({
    users: [],
    crews: [],
  });
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const searchTimeoutRef = useRef(null);

  // Calculate dynamic search margin for Android
  const getSearchMarginTop = () => {
    // Add extra spacing to account for sub-tabs (Friends, Crews, Suggested)
    const baseMargin = metrics.getSearchMarginTop();
    const subTabSpacing = metrics.getDynamicSpacing(100); // Extra space for sub-tabs

    // Decrease padding top for iOS specifically
    if (Platform.OS === "ios") {
      return Math.max(0, baseMargin + subTabSpacing - 60); // Reduce by 20 for iOS
    }

    return baseMargin + subTabSpacing;
  };

  // Cache keys
  const CACHE_KEY = "friends_list_cache";
  const CACHE_TIMESTAMP_KEY = "friends_list_timestamp";
  const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  // Cache helper functions
  const saveToCache = async (data) => {
    try {
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(data));
      await AsyncStorage.setItem(CACHE_TIMESTAMP_KEY, Date.now().toString());
    } catch (error) {
      console.error("Failed to save to cache:", error);
    }
  };

  const loadFromCache = async () => {
    try {
      const cachedData = await AsyncStorage.getItem(CACHE_KEY);
      const timestamp = await AsyncStorage.getItem(CACHE_TIMESTAMP_KEY);

      if (cachedData && timestamp) {
        const age = Date.now() - parseInt(timestamp);
        if (age < CACHE_DURATION) {
          return JSON.parse(cachedData);
        }
      }
      return null;
    } catch (error) {
      console.error("Failed to load from cache:", error);
      return null;
    }
  };

  const clearCache = async () => {
    try {
      await AsyncStorage.removeItem(CACHE_KEY);
      await AsyncStorage.removeItem(CACHE_TIMESTAMP_KEY);
    } catch (error) {
      console.error("Failed to clear cache:", error);
    }
  };

  // Fetch friends on component mount
  useEffect(() => {
    fetchFriends();
  }, []);

  // Function to fetch friends with caching
  const fetchFriends = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      // Try to load from cache first (only for initial load, not refresh)
      if (!isRefresh) {
        const cachedData = await loadFromCache();
        if (cachedData) {
          setFriends(cachedData);
          setLoading(false);

          // Refresh in background if cache is stale
          const timestamp = await AsyncStorage.getItem(CACHE_TIMESTAMP_KEY);
          if (timestamp) {
            const age = Date.now() - parseInt(timestamp);
            if (age >= CACHE_DURATION) {
              refreshInBackground();
            }
          }
          return;
        }
      }

      // Fetch fresh data
      const data = await apiService.social.getFriends();
      const friendsList = data.friends || [];
      setFriends(friendsList);

      // Save to cache on successful fetch
      await saveToCache(friendsList);
    } catch (err) {
      setError("Failed to load friends.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const refreshInBackground = async () => {
    try {
      setBackgroundRefreshing(true);
      const data = await apiService.social.getFriends();
      const friendsList = data.friends || [];
      setFriends(friendsList);
      await saveToCache(friendsList);
    } catch (err) {
      console.error("Background refresh failed:", err);
    } finally {
      setBackgroundRefreshing(false);
    }
  };

  // Function to refresh friends list (for pull-to-refresh)
  const refreshFriendsList = async () => {
    await fetchFriends(true);
  };

  // Handle friend removal from profile popup
  const handleFriendRemoved = (removedUsername) => {
    // Remove the friend from the local state immediately for better UX
    setFriends((prevFriends) =>
      prevFriends.filter((friend) => friend.username !== removedUsername),
    );

    // Clear cache and refresh in background
    clearCache();
    refreshInBackground();
  };

  // Debounced search function
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (searchQuery.trim().length >= 2) {
      searchTimeoutRef.current = setTimeout(() => {
        performSearch();
      }, 300); // 300ms delay
    } else {
      setSearchResults({ users: [], crews: [] });
    }

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery]);

  const performSearch = async () => {
    try {
      setSearchLoading(true);
      setSearchError(null);
      const results = await apiService.social.search(searchQuery);
      setSearchResults(results);
    } catch (err) {
      console.error("Search error:", err);
      setSearchError("Failed to perform search.");
    } finally {
      setSearchLoading(false);
    }
  };

  const handleFriendPress = (username) => {
    setSelectedUsername(username);
    setProfilePopupVisible(true);
  };

  const handleCloseProfile = () => {
    setProfilePopupVisible(false);
    setSelectedUsername("");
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
          placeholder="Search friends..."
          placeholderTextColor="#8E8E93"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            onPress={() => setSearchQuery("")}
            style={styles.clearButton}
          >
            <Ionicons name="close-circle" size={20} color="#8E8E93" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderFriendItem = ({ item }) => (
    <FriendCard
      user={item}
      onPress={handleFriendPress}
      showOptionsButton={true}
      onOptionsPress={handleFriendPress}
    />
  );

  const renderUserItem = ({ item }) => (
    <TouchableOpacity
      style={styles.searchUserItem}
      onPress={() => handleFriendPress(item.username)}
      activeOpacity={0.7}
    >
      <Image
        source={{
          uri: item.profile_photo || "https://via.placeholder.com/80",
        }}
        style={styles.searchAvatar}
      />
      <View style={styles.searchInfoContainer}>
        <Text
          style={[styles.searchFullName, { fontFamily: getFont("semibold") }]}
        >
          {item.first_name} {item.last_name}
        </Text>
        <Text
          style={[styles.searchUsername, { fontFamily: getFont("regular") }]}
        >
          {item.username}
        </Text>
      </View>
    </TouchableOpacity>
  );

  const handleCrewPress = (crew) => {
    if (navigation && navigation.navigate) {
      navigation.navigate("CrewDetails", { crewId: crew.crewId });
    }
  };

  const renderCrewItem = ({ item }) => (
    <TouchableOpacity
      style={styles.searchCrewItem}
      onPress={() => handleCrewPress(item)}
      activeOpacity={0.7}
    >
      <View style={styles.searchCrewIcon}>
        <Ionicons name="people" size={24} color="#FFFFFF" />
      </View>
      <View style={styles.searchInfoContainer}>
        <Text
          style={[styles.searchCrewName, { fontFamily: getFont("semibold") }]}
        >
          {item.name}
        </Text>
        <Text
          style={[styles.searchCrewLabel, { fontFamily: getFont("regular") }]}
        >
          Crew
        </Text>
      </View>
    </TouchableOpacity>
  );

  const renderSection = (title, data, renderItem, keyExtractor) => {
    if (!data || data.length === 0) return null;

    return (
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { fontFamily: getFont("bold") }]}>
          {title}
        </Text>
        <FlatList
          data={data}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.verticalList}
        />
      </View>
    );
  };

  const renderFriendsContent = () => {
    if (loading) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#007AFF" />
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      );
    }

    if (friends.length === 0) {
      return (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>No friends found.</Text>
        </View>
      );
    }

    return (
      <View style={styles.container}>
        {/* Background refresh indicator */}
        {backgroundRefreshing && (
          <View style={styles.backgroundRefreshIndicator}>
            <ActivityIndicator size="small" color="#FFFFFF" />
            <Text style={styles.backgroundRefreshText}>
              Updating friends list...
            </Text>
          </View>
        )}

        <FlatList
          data={friends}
          keyExtractor={(item) => item.user_id}
          renderItem={renderFriendItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refreshFriendsList}
              tintColor="#FFFFFF"
              colors={["#FFFFFF"]}
            />
          }
        />
      </View>
    );
  };

  const renderSearchContent = () => {
    if (searchLoading) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text
            style={[styles.loadingText, { fontFamily: getFont("regular") }]}
          >
            Searching...
          </Text>
        </View>
      );
    }

    if (searchError) {
      return (
        <View style={styles.centered}>
          <Ionicons name="alert-circle" size={60} color="#FF6B6B" />
          <Text style={[styles.errorText, { fontFamily: getFont("regular") }]}>
            {searchError}
          </Text>
        </View>
      );
    }

    const hasResults =
      searchResults.users.length > 0 || searchResults.crews.length > 0;

    if (!hasResults) {
      return (
        <View style={styles.centered}>
          <Ionicons name="search-outline" size={60} color="#8E8E93" />
          <Text style={[styles.emptyText, { fontFamily: getFont("regular") }]}>
            No results found for "{searchQuery}"
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.resultsContainer}>
        {renderSection(
          "Users",
          searchResults.users,
          renderUserItem,
          (item) => item.user_id,
        )}
        {renderSection(
          "Crews",
          searchResults.crews,
          renderCrewItem,
          (item) => item.crew_id,
        )}
      </View>
    );
  };

  const isSearching = searchQuery.trim().length >= 2;

  return (
    <View style={styles.container}>
      {renderSearchBar()}
      {isSearching ? renderSearchContent() : renderFriendsContent()}

      <ProfilePopup
        visible={profilePopupVisible}
        onClose={handleCloseProfile}
        username={selectedUsername}
        onFriendRemoved={handleFriendRemoved}
        navigation={navigation}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
    paddingVertical: 8,
  },
  clearButton: {
    marginLeft: 8,
    padding: 4,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  errorText: {
    color: "#FF6B6B",
    fontSize: 16,
    textAlign: "center",
    marginTop: 12,
  },
  emptyText: {
    color: "#8E8E93",
    fontSize: 16,
    textAlign: "center",
    marginTop: 12,
  },
  loadingText: {
    color: "#8E8E93",
    fontSize: 16,
    textAlign: "center",
    marginTop: 12,
  },
  listContent: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    paddingBottom: 100,
  },
  resultsContainer: {
    flex: 1,
    paddingHorizontal: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 12,
  },
  verticalList: {
    paddingVertical: 8,
  },

  searchUserItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    marginBottom: 10,
    gap: 10,
  },
  searchCrewItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    marginBottom: 10,
    gap: 10,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginBottom: 8,
  },
  searchAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  searchCrewIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  crewIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  infoContainer: {
    flex: 1,
    alignItems: "flex-start",
    justifyContent: "center",
    width: "100%",
  },
  searchInfoContainer: {
    flex: 1,
    marginLeft: 12,
  },
  username: {
    fontSize: 14,
    color: "#8E8E93",
    marginTop: 2,
    textAlign: "center",
  },
  searchUsername: {
    fontSize: 14,
    color: "#8E8E93",
    marginTop: 2,
  },
  fullName: {
    fontWeight: "bold",
    fontSize: 16,
    color: "#FFFFFF",
    textAlign: "center",
    marginBottom: 2,
  },
  searchFullName: {
    fontWeight: "bold",
    fontSize: 16,
    color: "#FFFFFF",
    marginBottom: 2,
  },
  crewName: {
    fontWeight: "bold",
    fontSize: 14,
    color: "#FFFFFF",
    textAlign: "center",
    marginBottom: 2,
  },
  searchCrewName: {
    fontWeight: "bold",
    fontSize: 16,
    color: "#FFFFFF",
    marginBottom: 2,
  },
  crewLabel: {
    fontSize: 12,
    color: "#8E8E93",
    textAlign: "center",
  },
  searchCrewLabel: {
    fontSize: 14,
    color: "#8E8E93",
  },
  backgroundRefreshIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 20,
  },
  backgroundRefreshText: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.8)",
    marginLeft: 8,
    fontFamily: getFont("regular"),
  },
});

export default FriendsList;

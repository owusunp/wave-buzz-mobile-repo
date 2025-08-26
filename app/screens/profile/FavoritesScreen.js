import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  Image,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  ImageBackground,
  Dimensions,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getFont } from "../../components/FontProvider";
import { useAlert } from "../../components/alerts";
import apiService from "../../../utilities/apiService";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect } from "react";
import TransparentSafeAreaView from "../../components/screen/TransparentSafeAreaView";
const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

const FavoritesScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { showError, showInfo } = useAlert();
  const queryClient = useQueryClient();

  useEffect(() => {
    const checkAuth = async () => {
      const isAuth = await apiService.isAuthenticated();
      const token = await apiService.getAuthToken?.(); // if you export getAuthToken
      console.log("🔐 Is authenticated:", isAuth);
      console.log("🔑 Has token:", !!token);
    };
    checkAuth();
  }, []);

  // Fetch favorited events
  const {
    data: favoritedEvents,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["favoritedEvents"],
    queryFn: async () => {
      console.log("🔄 Fetching favorited events from API...");
      const data = await apiService.account.getFavouritedEvents();
      console.log("✅ Favorited events received:", {
        hasData: !!data,
        count: data?.length || 0,
      });
      return data;
    },
    staleTime: 2 * 60 * 1000, // Cache for 2 minutes
    gcTime: 10 * 60 * 1000, // Keep in cache for 10 minutes
    refetchOnMount: "stale", // Only refetch if data is stale
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    retry: 2,
  });

  const onRefresh = () => {
    refetch();
  };

  const handleEventPress = (eventId) => {
    navigation.navigate("EventDetails", { eventId });
  };

  const handleRemoveFavorite = async (eventId) => {
    try {
      await apiService.explore.toggleFavorite(eventId);
      // Invalidate queries to refresh the list
      queryClient.invalidateQueries({ queryKey: ["favoritedEvents"] });
      showInfo("Removed", "Event removed from favorites");
    } catch (error) {
      showError("Error", "Failed to remove from favorites");
    }
  };

  const renderEventCard = (event) => (
    <TouchableOpacity
      key={event.eventId}
      style={styles.eventCard}
      onPress={() => handleEventPress(event.eventId)}
      activeOpacity={0.8}
    >
      <View style={styles.eventImageContainer}>
        {event.header_photo ? (
          <Image
            source={{ uri: event.header_photo }}
            style={styles.eventImage}
          />
        ) : (
          <View style={styles.placeholderImage}>
            <Ionicons name="calendar-outline" size={40} color="#666" />
          </View>
        )}
        <TouchableOpacity
          style={styles.favoriteButton}
          onPress={() => handleRemoveFavorite(event.eventId)}
        >
          <Ionicons name="heart" size={20} color="#E91E63" />
        </TouchableOpacity>
      </View>

      <View style={styles.eventContent}>
        <Text style={styles.eventTitle} numberOfLines={2}>
          {event.title}
        </Text>
      </View>
    </TouchableOpacity>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIcon}>
        <Ionicons name="heart-outline" size={80} color="#666" />
      </View>
      <Text style={styles.emptyTitle}>No Favorites Yet</Text>
      <Text style={styles.emptySubtitle}>
        Start exploring events and tap the heart icon to add them to your
        favorites
      </Text>
      <TouchableOpacity
        style={styles.exploreButton}
        onPress={() => navigation.navigate("Explore")}
      >
        <Text style={styles.exploreButtonText}>Explore Events</Text>
      </TouchableOpacity>
    </View>
  );

  if (isLoading) {
    return (
      <TransparentSafeAreaView
        style={[styles.container]}
      >
        <View
          style={[
            styles.header,
            { paddingTop: Platform.OS === "android" ? insets.top || 24 : 0 }
          ]}
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Favorites</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#008d95" />
          <Text style={styles.loadingText}>Loading your favorites...</Text>
        </View>
      </TransparentSafeAreaView>
    );
  }

  if (error) {
    return (
      <TransparentSafeAreaView
        style={[styles.container]}
      >
        <View
          style={[
            styles.header,
            { paddingTop: Platform.OS === "android" ? insets.top || 24 : 0 }
          ]}
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Favorites</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={60} color="#F44336" />
          <Text style={styles.errorText}>
            {error?.message || "Failed to load favorites"}
          </Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => refetch()}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </TransparentSafeAreaView>
    );
  }

  return (
    <TransparentSafeAreaView style={[styles.container]} edges={["top"]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { paddingTop: Platform.OS === "android" ? insets.top + 20 : 24 }
        ]}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Favorites</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isFetching}
            onRefresh={onRefresh}
            tintColor="#008d95"
            colors={["#008d95"]}
          />
        }
      >
        {/* Background refresh indicator */}
        {isFetching && favoritedEvents && (
          <View style={styles.refreshIndicator}>
            <ActivityIndicator size="small" color="#008d95" />
            <Text style={styles.refreshText}>Updating...</Text>
          </View>
        )}

        {favoritedEvents && favoritedEvents.length > 0 ? (
          <View style={styles.eventsContainer}>
            {favoritedEvents.map((event) => renderEventCard(event))}
          </View>
        ) : (
          renderEmptyState()
        )}

        <View style={styles.bottomSpacing} />
      </ScrollView>
    </TransparentSafeAreaView>
  );
};

// Wrap with React.memo to prevent unnecessary re-renders
export default React.memo(FavoritesScreen);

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
  headerRight: {
    width: 40,
    alignItems: "center",
  },
  countText: {
    fontSize: 14,
    color: "#008d95",
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  placeholder: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  refreshIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(76, 175, 80, 0.1)",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    marginBottom: 16,
    alignSelf: "center",
    gap: 8,
  },
  refreshText: {
    color: "#008d95",
    fontSize: 14,
    fontFamily: getFont("medium"),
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
  eventsContainer: {
    gap: 16,
  },
  eventCard: {
    borderRadius: 16,
    overflow: "hidden",
  },
  eventImageContainer: {
    position: "relative",
    height: 200,
  },
  eventImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
    borderRadius: 16,
  },
  placeholderImage: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  favoriteButton: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
  },
  eventContent: {
    padding: 16,
  },
  eventTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 12,
    fontFamily: getFont("bold"),
  },
  eventDetail: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    gap: 8,
  },
  eventDetailText: {
    fontSize: 14,
    color: "#B0B0B0",
    flex: 1,
    fontFamily: getFont("regular"),
  },
  priceContainer: {
    marginTop: 8,
    alignSelf: "flex-start",
  },
  priceText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#008d95",
    fontFamily: getFont("bold"),
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyIcon: {
    marginBottom: 24,
    opacity: 0.6,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    textAlign: "center",
    marginBottom: 12,
    fontFamily: getFont("bold"),
  },
  emptySubtitle: {
    fontSize: 16,
    color: "#B0B0B0",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 32,
    fontFamily: getFont("regular"),
  },
  exploreButton: {
    backgroundColor: "#008d95",
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 25,
  },
  exploreButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  bottomSpacing: {
    height: 40,
  },
});

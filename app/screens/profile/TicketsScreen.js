import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  Image,
  Alert,
  Dimensions,
  StatusBar,
  FlatList,
  ActivityIndicator,
  Share,
  Modal,
  ScrollView,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { getFont } from "../../components/FontProvider";
import apiService from "../../../utilities/apiService";
import { useDominantColor, createTheme } from "../../../tools/colorExtract";
import { useAlert } from "../../components/alerts";
import TransparentSafeAreaView from "../../components/screen/TransparentSafeAreaView";
const { width, height } = Dimensions.get("window");
const CARD_WIDTH = width * 0.9;
const CARD_HEIGHT = height * 0.65;
const SIDE_CARD_WIDTH = width * 0.2;

// Inline TicketDetailsModal Component
const TicketDetailsModal = ({ visible, onClose, ticketId, tickets }) => {
  const [ticketDetails, setTicketDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  useEffect(() => {
    if (visible && ticketId) {
      fetchTicketDetails();
    }
  }, [visible, ticketId]);

  // Reset states when modal closes
  useEffect(() => {
    if (!visible) {
      setTicketDetails(null);
      setImageLoaded(false);
    }
  }, [visible]);

  const fetchTicketDetails = async () => {
    try {
      setLoading(true);
      const response = await apiService.account.getUserTicketDetails(ticketId);
      setTicketDetails(response);

      // In React Native, we don't need to preload images like on web
      // The Image component handles caching automatically
      if (response?.header_photo) {
        setImageLoaded(true);
      }
    } catch (error) {
      console.error("Error fetching ticket details:", error);
      Alert.alert("Error", "Failed to load ticket details. Please try again.", [
        { text: "OK", onPress: onClose },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case "valid":
        return "#008d95";
      case "used":
        return "#FF9800";
      case "expired":
        return "#F44336";
      default:
        return "#9E9E9E";
    }
  };

  const getStatusIcon = (status) => {
    switch (status?.toLowerCase()) {
      case "valid":
        return "checkmark-circle";
      case "used":
        return "time";
      case "expired":
        return "close-circle";
      default:
        return "help-circle";
    }
  };

  const handleShare = async () => {
    if (!ticketDetails) return;

    try {
      await Share.share({
        message: `Check out my ticket for ${ticketDetails.eventTitle} on ${formatDate(ticketDetails.date)}!`,
        url: ticketDetails.qrCodeImage,
      });
    } catch (error) {
      console.error("Error sharing ticket:", error);
    }
  };

  // Get the background image from the ticket details or fallback to ticket data
  const getBackgroundImage = () => {
    if (ticketDetails?.header_photo) {
      return ticketDetails.header_photo;
    }

    // Find the current ticket from the tickets array to get the event image
    const currentTicket = tickets?.find((ticket) => {
      const id =
        ticket.ticket_id || ticket.id || ticket.ticketId || ticket.uuid;
      return id === ticketId;
    });

    return currentTicket?.event?.header_photo;
  };

  const backgroundImage = getBackgroundImage();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={modalStyles.container}>
        {/* Background - Always show event image if available */}
        {backgroundImage ? (
          <View style={modalStyles.backgroundContainer}>
            <Image
              source={{ uri: backgroundImage }}
              style={modalStyles.backgroundImage}
              blurRadius={30}
            />
            <LinearGradient
              colors={[
                "rgba(0, 0, 0, 0.4)",
                "rgba(0, 0, 0, 0.6)",
                "rgba(0, 0, 0, 0.8)",
                "rgba(0, 0, 0, 0.95)",
              ]}
              style={modalStyles.backgroundOverlay}
            />
          </View>
        ) : (
          <LinearGradient
            colors={["#1a1a2e", "#16213e", "#0f3460"]}
            style={modalStyles.gradientContainer}
          />
        )}

        {/* Header */}
        <View style={modalStyles.header}>
          <TouchableOpacity style={modalStyles.closeButton} onPress={onClose}>
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Content */}
        <ScrollView
          style={modalStyles.content}
          contentContainerStyle={modalStyles.contentContainer}
          showsVerticalScrollIndicator={false}
        >
          {loading ? (
            <View style={modalStyles.loadingContainer}>
              <ActivityIndicator size="large" color="#FFFFFF" />
              <Text style={modalStyles.loadingText}>
                Loading ticket details...
              </Text>
            </View>
          ) : ticketDetails ? (
            <>
              {/* Event Title */}
              <Text style={modalStyles.eventTitle}>
                {ticketDetails.eventTitle}
              </Text>

              {/* QR Code Section */}
              <View style={modalStyles.qrSection}>
                <Text style={modalStyles.qrTitle}>Admission QR Code</Text>
                <Text style={modalStyles.qrSubtitle}>
                  Present this QR code at the event for admission
                </Text>

                <View style={modalStyles.qrContainer}>
                  <Image
                    source={{
                      uri: ticketDetails.qrCodeImage,
                    }}
                    style={modalStyles.qrCode}
                    resizeMode="contain"
                  />
                </View>
              </View>

              {/* Event Details */}
              <View style={modalStyles.detailsSection}>
                <View style={modalStyles.detailItem}>
                  <View style={modalStyles.detailIcon}>
                    <Ionicons name="calendar" size={20} color="#FFFFFF" />
                  </View>
                  <View style={modalStyles.detailContent}>
                    <Text style={modalStyles.detailLabel}>Date</Text>
                    <Text style={modalStyles.detailValue}>
                      {formatDate(ticketDetails.date)}
                    </Text>
                  </View>
                </View>

                <View style={modalStyles.detailItem}>
                  <View style={modalStyles.detailIcon}>
                    <Ionicons name="person" size={20} color="#FFFFFF" />
                  </View>
                  <View style={modalStyles.detailContent}>
                    <Text style={modalStyles.detailLabel}>Guest Name</Text>
                    <Text style={modalStyles.detailValue}>
                      {ticketDetails.guestFirstName}{" "}
                      {ticketDetails.guestLastName}
                    </Text>
                  </View>
                </View>

                <View style={modalStyles.detailItem}>
                  <View style={modalStyles.detailIcon}>
                    <Ionicons name="mail" size={20} color="#FFFFFF" />
                  </View>
                  <View style={modalStyles.detailContent}>
                    <Text style={modalStyles.detailLabel}>Email</Text>
                    <Text style={modalStyles.detailValue}>
                      {ticketDetails.guestEmail}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Footer Notice */}
              <View style={modalStyles.footerNotice}>
                <Ionicons
                  name="information-circle-outline"
                  size={16}
                  color="#FFFFFF60"
                />
                <Text style={modalStyles.noticeText}>
                  Keep this ticket safe and present it at the event entrance for
                  admission.
                </Text>
              </View>
            </>
          ) : (
            <View style={modalStyles.errorContainer}>
              <Ionicons
                name="alert-circle-outline"
                size={60}
                color="#FFFFFF30"
              />
              <Text style={modalStyles.errorText}>
                Failed to load ticket details
              </Text>
              <TouchableOpacity
                style={modalStyles.retryButton}
                onPress={fetchTicketDetails}
              >
                <Text style={modalStyles.retryButtonText}>Retry</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
};

const TicketScreen = ({ navigation }) => {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [preloadedImages, setPreloadedImages] = useState(new Set());
  const [imagesReady, setImagesReady] = useState(false);
  // Add filter state
  const [filter, setFilter] = useState("current"); // 'current' or 'past'

  // Modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState(null);

  // Reference to FlatList for programmatic scrolling
  const flatListRef = useRef(null);

  // Custom alert hook
  const { showInfo } = useAlert();

  // Filter tickets based on filter state
  const filteredTickets = tickets.filter((ticket) => {
    const eventDate = ticket.event?.date ? new Date(ticket.event.date) : null;
    if (!eventDate) return false;
    // Remove time from both dates for accurate comparison
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    eventDate.setHours(0, 0, 0, 0);
    if (filter === "current") {
      return eventDate >= today;
    } else if (filter === "past") {
      return eventDate < today;
    }
    return true;
  });

  // Adjust currentIndex if out of bounds
  useEffect(() => {
    if (currentIndex >= filteredTickets.length) {
      setCurrentIndex(0);
    }
  }, [filter, filteredTickets.length]);

  const currentTicket = filteredTickets[currentIndex];
  const colorData = useDominantColor(
    currentTicket?.event?.header_photo,
    0.8,
    3,
  );
  const theme = createTheme(colorData);

  // Generate smooth gradient colors from the extracted dominant color
  const generateSmoothGradient = (baseColor) => {
    if (!baseColor) return ["#1a1a2e", "#16213e", "#0f3460"];

    const hex = baseColor.replace("#", "");
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);

    const createVariation = (
      r,
      g,
      b,
      brightnessFactor,
      saturationFactor = 1,
    ) => {
      const max = Math.max(r, g, b) / 255;
      const min = Math.min(r, g, b) / 255;
      const diff = max - min;

      let h = 0;
      if (diff !== 0) {
        if (max === r / 255) h = (g - b) / 255 / diff;
        else if (max === g / 255) h = 2 + (b - r) / 255 / diff;
        else h = 4 + (r - g) / 255 / diff;
      }
      h = Math.round(h * 60);
      if (h < 0) h += 360;

      const l = (max + min) / 2;
      const s = diff === 0 ? 0 : diff / (1 - Math.abs(2 * l - 1));

      const newL = Math.max(0.1, Math.min(0.9, l * brightnessFactor));
      const newS = Math.max(0.3, Math.min(1, s * saturationFactor));

      return `hsl(${h}, ${Math.round(newS * 100)}%, ${Math.round(newL * 100)}%)`;
    };

    return [
      createVariation(r, g, b, 0.8, 1.2),
      createVariation(r, g, b, 0.6, 1.1),
      createVariation(r, g, b, 0.4, 1.0),
      createVariation(r, g, b, 0.2, 0.9),
    ];
  };

  const backgroundColors = generateSmoothGradient(theme.primary);

  useEffect(() => {
    fetchTickets();
  }, []);

  useEffect(() => {
    if (tickets.length > 0 && !imagesReady) {
      preloadImages();
    }
  }, [tickets]);

  const preloadImage = (imageUrl) => {
    return new Promise((resolve, reject) => {
      if (!imageUrl || preloadedImages.has(imageUrl)) {
        resolve();
        return;
      }

      const image = new Image();
      image.onload = () => {
        setPreloadedImages((prev) => new Set([...prev, imageUrl]));
        resolve();
      };
      image.onerror = () => {
        console.warn("Failed to preload image:", imageUrl);
        resolve();
      };
      image.src = imageUrl;
    });
  };

  const preloadImages = async () => {
    try {
      const imagesToPreload = tickets
        .slice(0, 3)
        .map((ticket) => ticket.event.header_photo)
        .filter(Boolean);

      await Promise.all(imagesToPreload.map(preloadImage));
      setImagesReady(true);
    } catch (error) {
      console.warn("Error preloading images:", error);
      setImagesReady(true);
    }
  };

  const fetchTickets = async () => {
    try {
      setLoading(true);
      setImagesReady(false);
      const response = await apiService.account.getUserTickets();
      const fetchedTickets = response.tickets || [];
      setTickets(fetchedTickets);

      // If no tickets, we can immediately set loading to false
      if (fetchedTickets.length === 0) {
        setLoading(false);
        setImagesReady(true); // No images to preload
      }
    } catch (error) {
      console.error("Error fetching tickets:", error);
      Alert.alert("Error", "Failed to load your tickets. Please try again.", [
        { text: "OK" },
      ]);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tickets.length > 0 && imagesReady) {
      setLoading(false);
    }
  }, [tickets, imagesReady]);

  const onRefresh = async () => {
    setRefreshing(true);
    setPreloadedImages(new Set());
    await fetchTickets();
    setRefreshing(false);
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  const formatTime = (timeString) => {
    if (!timeString) return "";
    const [hours, minutes] = timeString.split(":");
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case "valid":
        return "#008d95";
      case "used":
        return "#FF9800";
      case "expired":
        return "#F44336";
      default:
        return "#9E9E9E";
    }
  };

  // Function to handle ticket press - opens modal
  const handleTicketPress = (ticket) => {
    // Try different possible property names for ticket ID
    const ticketId =
      ticket.ticket_id || ticket.id || ticket.ticketId || ticket.uuid;

    if (!ticketId) {
      console.error(
        "❌ No ticket ID found in ticket object. Available keys:",
        Object.keys(ticket),
      );
      Alert.alert(
        "Error",
        "Unable to find ticket ID. Please check the logs for ticket structure.",
      );
      return;
    }

    setSelectedTicketId(ticketId);
    setModalVisible(true);
  };

  const handleCloseModal = () => {
    setModalVisible(false);
    setSelectedTicketId(null);
  };

  const onViewableItemsChanged = ({ viewableItems }) => {
    if (viewableItems.length > 0) {
      const newIndex = viewableItems[0].index;
      setCurrentIndex(newIndex);
    }
  };

  const renderTicketItem = ({ item, index }) => {
    return (
      <View style={styles.cardContainer}>
        <View style={styles.card}>
          <Image
            source={{ uri: item.event.header_photo }}
            style={styles.cardImage}
            resizeMode="cover"
            cache="force-cache"
          />

          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.3)", "rgba(0,0,0,0.8)"]}
            style={styles.cardGradient}
          >
            <View style={styles.cardContent}>
              <View style={styles.cardHeader}>
                <Text style={styles.eventTitle} numberOfLines={2}>
                  {item.event.title}
                </Text>

                <View style={styles.statusBadge}>
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor: getStatusColor(item.status),
                      },
                    ]}
                  />
                  <Text style={styles.statusText}>{item.status}</Text>
                </View>
              </View>

              <View style={styles.eventDetails}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailText}>
                    {formatDate(item.event.date)} @{" "}
                    {formatTime(item.event.start_time)}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.qrButton}
                onPress={() => handleTicketPress(item)}
              >
                <Text style={styles.qrButtonText}>View ticket</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </View>
      </View>
    );
  };

  const EmptyState = () => (
    <View style={styles.emptyState}>
      <View style={styles.emptyIconContainer}>
        <Ionicons name="ticket-outline" size={64} color="#FFFFFF" />
      </View>
      <Text style={styles.emptyTitle}>
        {filter === "current" ? "No upcoming tickets" : "No past tickets"}
      </Text>
      <Text style={styles.emptySubtitle}>
        {filter === "current"
          ? "No upcoming experiences :( \nExplore what's available!"
          : "Your past event tickets will appear here after events end"}
      </Text>
      <TouchableOpacity
        style={styles.exploreButton}
        onPress={() => {
          // Switch to home tab with navbar visible
          if (navigation.switchToTab) {
            navigation.switchToTab("home");
          } else {
            // Fallback to going back if switchToTab is not available
            navigation.goBack();
          }
        }}
      >
        <Ionicons name="search-outline" size={18} color="#FFFFFF" />
        <Text style={styles.exploreButtonText}>Explore</Text>
      </TouchableOpacity>
    </View>
  );

  const NavigationButtons = () => (
    <View style={styles.navigationButtons}>
      <TouchableOpacity
        style={[
          styles.navButton,
          currentIndex === 0 && styles.navButtonDisabled,
        ]}
        onPress={() => {
          if (flatListRef.current && currentIndex > 0) {
            flatListRef.current.scrollToIndex({
              index: currentIndex - 1,
              animated: true,
            });
          }
        }}
        disabled={currentIndex === 0}
      >
        <Ionicons
          name="chevron-back"
          size={24}
          color={currentIndex === 0 ? "#FFFFFF30" : "#FFFFFF"}
        />
      </TouchableOpacity>

      <View style={styles.indicators}>
        {filteredTickets.map((_, index) => (
          <View
            key={index}
            style={[
              styles.indicator,
              index === currentIndex && styles.indicatorActive,
            ]}
          />
        ))}
      </View>

      <TouchableOpacity
        style={[
          styles.navButton,
          currentIndex === filteredTickets.length - 1 &&
            styles.navButtonDisabled,
        ]}
        onPress={() => {
          if (
            flatListRef.current &&
            currentIndex < filteredTickets.length - 1
          ) {
            flatListRef.current.scrollToIndex({
              index: currentIndex + 1,
              animated: true,
            });
          }
        }}
        disabled={currentIndex === filteredTickets.length - 1}
      >
        <Ionicons
          name="chevron-forward"
          size={24}
          color={
            currentIndex === filteredTickets.length - 1
              ? "#FFFFFF30"
              : "#FFFFFF"
          }
        />
      </TouchableOpacity>
    </View>
  );

  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="transparent"
        translucent
      />

      {/* Background Image from Current Ticket */}
      {currentTicket?.event?.header_photo && (
        <View style={styles.backgroundContainer}>
          <Image
            source={{ uri: currentTicket.event.header_photo }}
            style={styles.backgroundImage}
            blurRadius={25}
            cache="force-cache"
          />
          <LinearGradient
            colors={[
              "rgba(0, 0, 0, 0.3)",
              "rgba(0, 0, 0, 0.5)",
              "rgba(0, 0, 0, 0.7)",
              "rgba(0, 0, 0, 0.9)",
            ]}
            style={styles.backgroundOverlay}
          />
        </View>
      )}

      {/* Fallback gradient if no image */}
      {!currentTicket?.event?.header_photo && (
        <LinearGradient
          colors={backgroundColors}
          style={styles.gradientContainer}
        />
      )}

      {/* Header */}
      <TransparentSafeAreaView style={styles.safeArea}>
        <View
          style={[
            styles.header,
            Platform.OS === "android" && { paddingTop: insets.top || 24 },
          ]}
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: "#FFFFFF" }]}>
            My Tickets
          </Text>
          <TouchableOpacity
            style={styles.helpButton}
            onPress={() => {
              showInfo(
                "How to Navigate",
                "Swipe left or right to browse through your tickets, or use the arrow buttons at the bottom.",
              );
            }}
          >
            <Ionicons name="help-circle-outline" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
        {/* Filter Buttons */}
        <View style={styles.filterButtonRow}>
          <TouchableOpacity
            style={[
              styles.filterButton,
              filter === "current" && styles.filterButtonActive,
            ]}
            onPress={() => setFilter("current")}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.filterButtonText,
                filter === "current" && styles.filterButtonTextActive,
              ]}
            >
              Current
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.filterButton,
              filter === "past" && styles.filterButtonActive,
            ]}
            onPress={() => setFilter("past")}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.filterButtonText,
                filter === "past" && styles.filterButtonTextActive,
              ]}
            >
              Past
            </Text>
          </TouchableOpacity>
        </View>
      </TransparentSafeAreaView>

      {/* Content */}
      <View style={styles.content}>
        {loading || !imagesReady ? (
          <View style={styles.loadingContainer}>
            <Text style={[styles.loadingText, { color: "#FFFFFF" }]}>
              {filteredTickets.length === 0
                ? "Loading your tickets..."
                : "Preparing images..."}
            </Text>
          </View>
        ) : filteredTickets.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            <FlatList
              data={filteredTickets}
              renderItem={renderTicketItem}
              keyExtractor={(item) =>
                item.ticket_id || item.id || item.ticketId || item.uuid
              }
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              snapToInterval={width}
              snapToAlignment="center"
              decelerationRate="fast"
              onViewableItemsChanged={onViewableItemsChanged}
              viewabilityConfig={{
                itemVisiblePercentThreshold: 50,
              }}
              refreshing={refreshing}
              onRefresh={onRefresh}
              ref={flatListRef}
              removeClippedSubviews={false}
              initialNumToRender={3}
              maxToRenderPerBatch={3}
              windowSize={5}
              getItemLayout={(data, index) => ({
                length: width,
                offset: width * index,
                index,
              })}
            />
            <NavigationButtons />
          </>
        )}
      </View>

      {/* Ticket Details Modal */}
      <TicketDetailsModal
        visible={modalVisible}
        onClose={handleCloseModal}
        ticketId={selectedTicketId}
        tickets={filteredTickets}
      />
    </View>
  );
};

// Modal Styles
const modalStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backgroundContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  backgroundImage: {
    width: "100%",
    height: "100%",
  },
  backgroundOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  gradientContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFFFFF",
    fontFamily: getFont("bold"),
  },
  shareButton: {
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
  contentContainer: {
    paddingBottom: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
  },
  loadingText: {
    color: "#FFFFFF80",
    fontSize: 16,
    marginTop: 16,
    fontFamily: getFont("regular"),
  },
  eventImageContainer: {
    height: 200,
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 16,
    overflow: "hidden",
  },
  eventImage: {
    width: "100%",
    height: "100%",
  },
  eventImageOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "flex-end",
    alignItems: "flex-end",
    padding: 16,
  },
  statusContainer: {
    alignSelf: "flex-end",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 6,
    fontFamily: getFont("semiBold"),
  },
  eventTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 24,
    lineHeight: 32,
    fontFamily: getFont("bold"),
  },
  detailsSection: {
    marginHorizontal: 20,
    marginBottom: 32,
  },
  detailItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 12,
    padding: 16,
  },
  detailIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  detailContent: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 14,
    color: "#FFFFFF60",
    marginBottom: 4,
    fontFamily: getFont("regular"),
  },
  detailValue: {
    fontSize: 16,
    color: "#FFFFFF",
    fontWeight: "500",
    fontFamily: getFont("medium"),
  },
  qrSection: {
    marginHorizontal: 20,
    marginBottom: 32,
    alignItems: "center",
  },
  qrTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 8,
    fontFamily: getFont("bold"),
  },
  qrSubtitle: {
    fontSize: 14,
    color: "#FFFFFF60",
    textAlign: "center",
    marginBottom: 24,
    fontFamily: getFont("regular"),
  },
  qrContainer: {
    backgroundColor: "#FFFFFF",
    padding: 5,
    borderRadius: 16,
    marginBottom: 24,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  qrCode: {
    width: 300,
    height: 300,
  },
  qrActions: {
    flexDirection: "row",
    justifyContent: "center",
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  actionButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 8,
    fontFamily: getFont("semiBold"),
  },
  footerNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginHorizontal: 20,
    padding: 16,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderRadius: 12,
  },
  noticeText: {
    flex: 1,
    color: "#FFFFFF60",
    fontSize: 14,
    lineHeight: 20,
    marginLeft: 12,
    fontFamily: getFont("regular"),
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
  },
  errorText: {
    color: "#FFFFFF80",
    fontSize: 18,
    marginTop: 16,
    marginBottom: 24,
    fontFamily: getFont("medium"),
  },
  retryButton: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
    fontFamily: getFont("semiBold"),
  },
});

// Main Screen Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1a1a2e",
  },
  backgroundContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
  },
  backgroundImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  backgroundOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  gradientContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
  },
  safeArea: {
    flex: 0,
    zIndex: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 5,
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
  helpButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    flex: 1,
    justifyContent: "center",
    zIndex: 5,
    paddingTop: 20,
  },
  cardContainer: {
    width: width,
    alignItems: "center",
    justifyContent: "flex-start",
    paddingHorizontal: 20,
    paddingVertical: 0,
  },
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 20,
    overflow: "hidden",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    backgroundColor: "#FFFFFF",
  },
  cardImage: {
    width: "100%",
    height: "100%",
    position: "absolute",
  },
  cardGradient: {
    flex: 1,
    justifyContent: "flex-end",
  },
  cardContent: {
    padding: 20,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  eventTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#FFFFFF",
    flex: 1,
    marginRight: 12,
    fontFamily: getFont("bold"),
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    color: "#FFFFFF",
    fontFamily: getFont("medium"),
  },
  eventDetails: {
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  detailText: {
    fontSize: 16,
    color: "#FFFFFF",
    marginLeft: 8,
    fontFamily: getFont("medium"),
  },
  qrButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingVertical: 12,
    borderRadius: 24,
  },
  qrButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 8,
    fontFamily: getFont("semiBold"),
  },
  navigationButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 30,
    paddingBottom: 30,
  },
  navButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  navButtonDisabled: {
    backgroundColor: "rgba(255, 255, 255, 0.05)",
  },
  indicators: {
    flexDirection: "row",
    alignItems: "center",
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    marginHorizontal: 4,
  },
  indicatorActive: {
    backgroundColor: "#FFFFFF",
    width: 24,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
  },
  emptyIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 16,
    fontFamily: getFont("bold"),
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 16,
    color: "#FFFFFF80",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 40,
    fontFamily: getFont("regular"),
    maxWidth: 280,
  },
  exploreButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 30,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  exploreButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
    fontFamily: getFont("semiBold"),
    marginLeft: 8,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    color: "#FFFFFF80",
    fontSize: 16,
    fontFamily: getFont("regular"),
  },
  filterButtonRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 5,
    marginBottom: 0,
    gap: 10,
  },
  filterButton: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 24,
    width: 110,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 12,
    marginHorizontal: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    opacity: 0.7,
  },
  filterButtonActive: {
    backgroundColor: "rgba(255,255,255,0.18)",
    borderColor: "#fff",
    opacity: 1,
  },
  filterButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    fontFamily: getFont("semiBold"),
    opacity: 0.8,
  },
  filterButtonTextActive: {
    color: "#fff",
    opacity: 1,
  },
});

export default TicketScreen;

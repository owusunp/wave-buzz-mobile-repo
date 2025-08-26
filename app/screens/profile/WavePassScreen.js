import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  Dimensions,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { getFont } from "../../components/FontProvider";
import apiService from "../../../utilities/apiService";
import { useAlert } from "../../components/alerts";
import TransparentSafeAreaView from "../../components/screen/TransparentSafeAreaView";

const { width, height } = Dimensions.get("window");

const WavePassScreen = ({ navigation }) => {
  console.log("🚀 [WavePassScreen] Component initializing");

  const insets = useSafeAreaInsets();
  const { showError, showInfo } = useAlert();

  // State management
  const [wavePassData, setWavePassData] = useState(null);
  const [ticketsData, setTicketsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [qrImageLoaded, setQrImageLoaded] = useState(false);

  console.log("📊 [WavePassScreen] Initial state:", {
    hasWavePassData: !!wavePassData,
    hasTicketsData: !!ticketsData,
    loading,
    refreshing,
    qrImageLoaded,
  });

  // Fetch WAVE Pass data
  const fetchWavePassData = useCallback(async () => {
    try {
      console.log("🔄 [WavePassScreen] Starting WAVE Pass data fetch...");
      const startTime = Date.now();

      const wavePassResponse = await apiService.account.getWavePass();
      const fetchDuration = Date.now() - startTime;

      console.log(
        `✅ [WavePassScreen] WAVE Pass data fetched in ${fetchDuration}ms:`,
        {
          hasResponse: !!wavePassResponse,
          user_id: wavePassResponse?.user_id,
          username: wavePassResponse?.username,
          hasQrCode: !!wavePassResponse?.universal_qr_code,
          hasQrImageUrl: !!wavePassResponse?.universal_qr_code_image_url,
          qrImageUrl: wavePassResponse?.universal_qr_code_image_url,
          fullResponse: wavePassResponse,
        },
      );

      setWavePassData(wavePassResponse);
      console.log("📱 [WavePassScreen] WAVE Pass state updated");
    } catch (error) {
      console.error("❌ [WavePassScreen] Error fetching WAVE Pass data:", {
        error: error.message,
        stack: error.stack,
        response: error.response?.data,
        status: error.response?.status,
      });
      showError("Error", "Failed to load your WAVE Pass. Please try again.");
    }
  }, [showError]);

  // Fetch tickets associated with WAVE Pass
  const fetchTicketsData = useCallback(async () => {
    try {
      console.log("🎫 [WavePassScreen] Starting tickets data fetch...");
      const startTime = Date.now();

      const ticketsResponse =
        await apiService.account.getAllUserTicketsAssociatedWithWavePass();
      const fetchDuration = Date.now() - startTime;

      console.log(
        `✅ [WavePassScreen] Tickets data fetched in ${fetchDuration}ms:`,
        {
          hasResponse: !!ticketsResponse,
          totalTickets: ticketsResponse?.total_tickets,
          ticketsCount: ticketsResponse?.tickets?.length,
          hasUniversalQr: ticketsResponse?.has_universal_qr,
          statistics: ticketsResponse?.statistics,
          tickets: ticketsResponse?.tickets?.map((ticket) => ({
            ticket_id: ticket.ticket_id,
            status: ticket.status,
            eventTitle: ticket.event?.title,
            eventDate: ticket.event?.date,
            eventId: ticket.event?.event_id,
          })),
          fullResponse: ticketsResponse,
        },
      );

      setTicketsData(ticketsResponse);
      console.log("🎫 [WavePassScreen] Tickets state updated");
    } catch (error) {
      console.error("❌ [WavePassScreen] Error fetching tickets data:", {
        error: error.message,
        stack: error.stack,
        response: error.response?.data,
        status: error.response?.status,
      });
      showError("Error", "Failed to load your events. Please try again.");
    }
  }, [showError]);

  // Initial data fetch
  const fetchAllData = useCallback(async () => {
    console.log("🔄 [WavePassScreen] Starting complete data fetch...");
    const startTime = Date.now();

    setLoading(true);
    console.log("📊 [WavePassScreen] Loading state set to true");

    try {
      await Promise.all([fetchWavePassData(), fetchTicketsData()]);
      const fetchDuration = Date.now() - startTime;
      console.log(
        `✅ [WavePassScreen] All data fetched successfully in ${fetchDuration}ms`,
      );
    } catch (error) {
      console.error("❌ [WavePassScreen] Error during data fetch:", {
        error: error.message,
        stack: error.stack,
      });
    } finally {
      setLoading(false);
      console.log("📊 [WavePassScreen] Loading state set to false");
    }
  }, [fetchWavePassData, fetchTicketsData]);

  // Refresh handler
  const onRefresh = useCallback(async () => {
    console.log("🔄 [WavePassScreen] Refresh triggered by user");
    const startTime = Date.now();

    setRefreshing(true);
    setQrImageLoaded(false);
    console.log(
      "📊 [WavePassScreen] Refresh state: refreshing=true, qrImageLoaded=false",
    );

    await fetchAllData();

    const refreshDuration = Date.now() - startTime;
    setRefreshing(false);
    console.log(
      `✅ [WavePassScreen] Refresh completed in ${refreshDuration}ms`,
    );
  }, [fetchAllData]);

  // Track state changes
  useEffect(() => {
    console.log("📊 [WavePassScreen] WAVE Pass data state changed:", {
      hasData: !!wavePassData,
      user_id: wavePassData?.user_id,
      username: wavePassData?.username,
      hasQrCode: !!wavePassData?.universal_qr_code,
      hasQrImageUrl: !!wavePassData?.universal_qr_code_image_url,
    });
  }, [wavePassData]);

  useEffect(() => {
    const eventGroupsCount = ticketsData?.tickets
      ? getUpcomingEventsGrouped().length
      : 0;
    const upcomingTicketsCount = ticketsData?.tickets
      ? ticketsData.tickets.filter((ticket) => {
          const eventDate = ticket.event?.date
            ? new Date(ticket.event.date)
            : null;
          if (!eventDate) return false;
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          eventDate.setHours(0, 0, 0, 0);
          return eventDate >= today;
        }).length
      : 0;

    console.log("📊 [WavePassScreen] Tickets data state changed:", {
      hasData: !!ticketsData,
      totalTickets: ticketsData?.total_tickets,
      ticketsCount: ticketsData?.tickets?.length,
      eventGroupsCount,
      upcomingTicketsCount,
    });
  }, [ticketsData]);

  useEffect(() => {
    console.log("📊 [WavePassScreen] Loading state changed:", loading);
  }, [loading]);

  useEffect(() => {
    console.log("📊 [WavePassScreen] Refreshing state changed:", refreshing);
  }, [refreshing]);

  useEffect(() => {
    console.log(
      "📊 [WavePassScreen] QR Image loaded state changed:",
      qrImageLoaded,
    );
  }, [qrImageLoaded]);

  // Initial load
  useEffect(() => {
    console.log(
      "🚀 [WavePassScreen] Component mounted, triggering initial data fetch",
    );
    fetchAllData();

    return () => {
      console.log("🔥 [WavePassScreen] Component unmounting");
    };
  }, [fetchAllData]);

  // Format date for display
  const formatDate = (dateString) => {
    if (!dateString) return "Date TBD";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  // Format time for display
  const formatTime = (timeString) => {
    if (!timeString) return "";
    const [hours, minutes] = timeString.split(":");
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  // Get status color for tickets
  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case "valid":
        return "#008d95";
      case "scanned":
        return "#FF9800";
      case "invalid":
        return "#F44336";
      default:
        return "#9E9E9E";
    }
  };

  // Filter and group upcoming events
  const getUpcomingEventsGrouped = () => {
    console.log(
      "🔍 [WavePassScreen] Filtering and grouping upcoming events...",
    );

    if (!ticketsData?.tickets) {
      console.log("⚠️ [WavePassScreen] No tickets data available");
      return [];
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    console.log(
      "📅 [WavePassScreen] Today's date for filtering:",
      today.toISOString(),
    );

    const allTickets = ticketsData.tickets;
    console.log(
      `🎫 [WavePassScreen] Processing ${allTickets.length} total tickets`,
    );

    // Filter upcoming tickets
    const upcomingTickets = allTickets.filter((ticket) => {
      const eventDate = ticket.event?.date ? new Date(ticket.event.date) : null;

      if (!eventDate) {
        console.log(
          `⚠️ [WavePassScreen] Ticket ${ticket.ticket_id} has no event date`,
        );
        return false;
      }

      eventDate.setHours(0, 0, 0, 0);
      const isUpcoming = eventDate >= today;

      console.log(
        `🔍 [WavePassScreen] Ticket ${ticket.ticket_id} (${ticket.event?.title}):`,
        {
          eventDate: eventDate.toISOString(),
          today: today.toISOString(),
          isUpcoming,
        },
      );

      return isUpcoming;
    });

    // Group tickets by event ID
    const groupedEvents = upcomingTickets.reduce((groups, ticket) => {
      const eventId = ticket.event?.event_id;
      if (!eventId) {
        console.log(
          `⚠️ [WavePassScreen] Ticket ${ticket.ticket_id} has no event_id`,
        );
        return groups;
      }

      if (!groups[eventId]) {
        groups[eventId] = {
          event: ticket.event,
          tickets: [],
        };
      }

      groups[eventId].tickets.push(ticket);
      return groups;
    }, {});

    // Sort tickets within each group by status priority
    Object.values(groupedEvents).forEach((group) => {
      group.tickets.sort((a, b) => {
        const getStatusPriority = (status) => {
          switch (status?.toLowerCase()) {
            case "valid":
              return 1;
            case "scanned":
              return 2;
            default:
              return 3;
          }
        };
        return getStatusPriority(a.status) - getStatusPriority(b.status);
      });
    });

    // Convert to array and sort by event date
    const eventGroups = Object.values(groupedEvents).sort((a, b) => {
      const dateA = new Date(a.event?.date || 0);
      const dateB = new Date(b.event?.date || 0);
      return dateA - dateB;
    });

    console.log(
      `✅ [WavePassScreen] Found ${eventGroups.length} upcoming event groups:`,
      eventGroups.map((group) => ({
        event_id: group.event?.event_id,
        title: group.event?.title,
        date: group.event?.date,
        ticketCount: group.tickets.length,
        tickets: group.tickets.map((t) => ({
          ticket_id: t.ticket_id,
          status: t.status,
        })),
      })),
    );

    return eventGroups;
  };

  // Render QR Code section
  const renderQRSection = () => {
    console.log("🎨 [WavePassScreen] Rendering QR section:", {
      hasWavePassData: !!wavePassData,
      hasQrImageUrl: !!wavePassData?.universal_qr_code_image_url,
      qrImageUrl: wavePassData?.universal_qr_code_image_url,
      username: wavePassData?.username,
      qrImageLoaded,
      loading,
    });

    return (
      <View style={styles.qrSection}>
        <LinearGradient
          colors={["rgba(0, 141, 149, 0.1)", "rgba(0, 141, 149, 0.05)"]}
          style={styles.qrContainer}
        >
          <Text style={styles.qrTitle}>Your WAVE Pass</Text>
          <Text style={styles.qrSubtitle}>
            Show this QR code for entry to all your events
          </Text>

          {wavePassData?.universal_qr_code_image_url ? (
            <View style={styles.qrImageContainer}>
              {!qrImageLoaded && (
                <View style={styles.qrPlaceholder}>
                  <ActivityIndicator size="large" color="#008d95" />
                  <Text style={styles.loadingText}>Loading QR Code...</Text>
                </View>
              )}
              <Image
                source={{
                  uri: wavePassData.universal_qr_code_image_url,
                }}
                style={[styles.qrImage, { opacity: qrImageLoaded ? 1 : 0 }]}
                onLoad={() => {
                  console.log(
                    "✅ [WavePassScreen] QR Code image loaded successfully",
                  );
                  setQrImageLoaded(true);
                }}
                onError={(error) => {
                  console.error(
                    "❌ [WavePassScreen] QR Code image failed to load:",
                    {
                      error: error.nativeEvent,
                      imageUrl: wavePassData.universal_qr_code_image_url,
                    },
                  );
                  showError("Error", "Failed to load QR code. Please refresh.");
                }}
              />
            </View>
          ) : (
            <View style={styles.qrPlaceholder}>
              <Ionicons name="qr-code-outline" size={60} color="#666" />
              <Text style={styles.noQrText}>
                {loading ? "Loading QR Code..." : "QR Code not available"}
              </Text>
            </View>
          )}

          {wavePassData?.username && (
            <Text style={styles.qrFooter}>@{wavePassData.username}</Text>
          )}
        </LinearGradient>
      </View>
    );
  };

  // Render individual ticket within a group
  const renderTicketItem = (ticket, index) => {
    console.log(`🎟️ [WavePassScreen] Rendering ticket item ${index}:`, {
      ticket_id: ticket.ticket_id,
      status: ticket.status,
    });

    return (
      <View key={ticket.ticket_id || index} style={styles.ticketItem}>
        <View
          style={[
            styles.ticketStatusBadge,
            { backgroundColor: getStatusColor(ticket.status) },
          ]}
        >
          <Text style={styles.ticketStatusText}>
            {ticket.status || "Unknown"}
          </Text>
        </View>
      </View>
    );
  };

  // Render event group with all its tickets
  const renderEventGroup = (eventGroup, index) => {
    const { event, tickets } = eventGroup;

    console.log(`🎪 [WavePassScreen] Rendering event group ${index}:`, {
      event_id: event?.event_id,
      eventTitle: event?.title,
      ticketCount: tickets.length,
      hasHeaderPhoto: !!event?.header_photo,
    });

    return (
      <View key={event?.event_id || index} style={styles.eventGroup}>
        {/* Event Header */}
        <TouchableOpacity
          style={styles.eventGroupHeader}
          onPress={() => {
            console.log(`🔗 [WavePassScreen] Event group header pressed:`, {
              event_id: event?.event_id,
              eventTitle: event?.title,
            });

            if (event?.event_id) {
              console.log(
                `🧭 [WavePassScreen] Navigating to EventDetails with eventId: ${event.event_id}`,
              );
              navigation.navigate("EventDetails", {
                eventId: event.event_id,
              });
            } else {
              console.log(
                "⚠️ [WavePassScreen] Cannot navigate - no event_id available",
              );
            }
          }}
        >
          {event?.header_photo && (
            <Image
              source={{ uri: event.header_photo }}
              style={styles.eventGroupImage}
            />
          )}

          <View style={styles.eventGroupContent}>
            <View style={styles.eventGroupTitleSection}>
              <Text style={styles.eventGroupTitle} numberOfLines={2}>
                {event?.title || "Untitled Event"}
              </Text>
              <View style={styles.ticketCountBadge}>
                <Text style={styles.ticketCountText}>
                  {tickets.length} ticket
                  {tickets.length !== 1 ? "s" : ""}
                </Text>
              </View>
            </View>

            <View style={styles.eventGroupDetails}>
              <View style={styles.eventDetailRow}>
                <Ionicons name="calendar-outline" size={16} color="#666" />
                <Text style={styles.eventDetailText}>
                  {formatDate(event?.date)}
                </Text>
              </View>

              {event?.start_time && (
                <View style={styles.eventDetailRow}>
                  <Ionicons name="time-outline" size={16} color="#666" />
                  <Text style={styles.eventDetailText}>
                    {formatTime(event.start_time)}
                  </Text>
                </View>
              )}

              {event?.venue && (
                <View style={styles.eventDetailRow}>
                  <Ionicons name="location-outline" size={16} color="#666" />
                  <Text style={styles.eventDetailText} numberOfLines={1}>
                    {event.venue}
                  </Text>
                </View>
              )}
            </View>
          </View>

          <View style={styles.eventGroupArrow}>
            <Ionicons name="chevron-forward" size={20} color="#666" />
          </View>
        </TouchableOpacity>

        {/* Tickets List */}
        <View style={styles.ticketsContainer}>
          {tickets.map((ticket, ticketIndex) =>
            renderTicketItem(ticket, ticketIndex),
          )}
        </View>
      </View>
    );
  };

  // Render events section
  const renderEventsSection = () => {
    console.log("🎪 [WavePassScreen] Rendering events section");
    const eventGroups = getUpcomingEventsGrouped();
    const totalTickets = eventGroups.reduce(
      (sum, group) => sum + group.tickets.length,
      0,
    );

    return (
      <View style={styles.eventsSection}>
        <View style={styles.eventsSectionHeader}>
          <Text style={styles.eventsTitle}>Your Events</Text>
          {ticketsData?.total_tickets && (
            <Text style={styles.eventsCount}>
              {eventGroups.length} event
              {eventGroups.length !== 1 ? "s" : ""} • {totalTickets} ticket
              {totalTickets !== 1 ? "s" : ""}
            </Text>
          )}
        </View>

        {eventGroups.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={60} color="#666" />
            <Text style={styles.emptyStateTitle}>No Upcoming Events</Text>
            <Text style={styles.emptyStateText}>
              Your purchased events will appear here. Browse events to get
              started!
            </Text>
            <TouchableOpacity
              style={styles.browseButton}
              onPress={() => {
                console.log(
                  "🏠 [WavePassScreen] Browse Events button pressed, switching to Home tab",
                );
                navigation.switchToTab("home");
              }}
            >
              <Text style={styles.browseButtonText}>Explore Experiences</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.eventsList}>
            {eventGroups.map((eventGroup, index) =>
              renderEventGroup(eventGroup, index),
            )}
          </View>
        )}
      </View>
    );
  };

  // Loading state
  if (loading) {
    console.log("⏳ [WavePassScreen] Rendering loading state");
    return (
      <TransparentSafeAreaView
        style={[styles.container, { paddingTop: insets.top }]}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => {
              console.log("⬅️ [WavePassScreen] Back button pressed");
              navigation.goBack();
            }}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>WAVE Pass</Text>
          <View style={{ width: 24 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#008d95" />
          <Text style={styles.loadingText}>Loading your WAVE Pass...</Text>
        </View>
      </TransparentSafeAreaView>
    );
  }

  // Final render debugging
  const eventGroups = getUpcomingEventsGrouped();
  const upcomingEventsCount = eventGroups.length;
  const upcomingTicketsCount = eventGroups.reduce(
    (sum, group) => sum + group.tickets.length,
    0,
  );
  console.log(
    "🎨 [WavePassScreen] Rendering main component with final state:",
    {
      loading,
      refreshing,
      hasWavePassData: !!wavePassData,
      hasTicketsData: !!ticketsData,
      qrImageLoaded,
      upcomingEventsCount,
      upcomingTicketsCount,
      qrImageUrl:
        wavePassData?.universal_qr_code_image_url?.substring(0, 50) + "...",
    },
  );

  return (
    <TransparentSafeAreaView
      style={[styles.container, { paddingTop: insets.top }]}
    >
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            console.log("⬅️ [WavePassScreen] Back button pressed");
            navigation.goBack();
          }}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>WAVE Pass</Text>
        <TouchableOpacity
          onPress={() => {
            console.log("🔄 [WavePassScreen] Refresh button pressed");
            onRefresh();
          }}
        >
          <Ionicons name="refresh" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#008d95"
            colors={["#008d95"]}
          />
        }
      >
        {renderQRSection()}
        {renderEventsSection()}
        <View style={styles.bottomSpacing} />
      </ScrollView>
    </TransparentSafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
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

  // QR Section Styles
  qrSection: {
    marginTop: 20,
    marginBottom: 30,
  },
  qrContainer: {
    borderRadius: 20,
    padding: 30,
    alignItems: "center",
  },
  qrTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 8,
    fontFamily: getFont("bold"),
  },
  qrSubtitle: {
    fontSize: 16,
    color: "#B0B0B0",
    textAlign: "center",
    marginBottom: 30,
    fontFamily: getFont("regular"),
  },
  qrImageContainer: {
    position: "relative",
    width: 200,
    height: 200,
    marginBottom: 20,
  },
  qrImage: {
    width: 200,
    height: 200,
    borderRadius: 16,
    backgroundColor: "#fff",
  },
  qrPlaceholder: {
    width: 200,
    height: 200,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.2)",
    borderStyle: "dashed",
  },
  noQrText: {
    marginTop: 12,
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    fontFamily: getFont("regular"),
  },
  qrFooter: {
    fontSize: 16,
    color: "#008d95",
    fontWeight: "600",
    fontFamily: getFont("semiBold"),
  },

  // Events Section Styles
  eventsSection: {
    marginBottom: 20,
  },
  eventsSectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  eventsTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  eventsCount: {
    fontSize: 14,
    color: "#008d95",
    fontFamily: getFont("medium"),
  },
  eventsList: {
    gap: 16,
  },

  // Event Group Styles
  eventGroup: {
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  eventGroupHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.05)",
  },
  eventGroupImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    marginRight: 12,
  },
  eventGroupContent: {
    flex: 1,
  },
  eventGroupTitleSection: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  eventGroupTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    marginRight: 12,
    fontFamily: getFont("bold"),
  },
  ticketCountBadge: {
    backgroundColor: "rgba(0, 141, 149, 0.2)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  ticketCountText: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#008d95",
    fontFamily: getFont("bold"),
  },
  eventGroupDetails: {
    gap: 4,
  },
  eventDetailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  eventDetailText: {
    fontSize: 14,
    color: "#B0B0B0",
    fontFamily: getFont("regular"),
    flex: 1,
  },
  eventGroupArrow: {
    marginLeft: 8,
    opacity: 0.6,
  },

  // Tickets Container Styles
  ticketsContainer: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 8,
  },
  ticketItem: {
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderRadius: 8,
    padding: 8,
    borderLeftWidth: 3,
    borderLeftColor: "#008d95",
    alignItems: "flex-start",
  },
  ticketStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  ticketStatusText: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },

  // Empty State Styles
  emptyState: {
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
    marginTop: 16,
    marginBottom: 8,
    fontFamily: getFont("bold"),
  },
  emptyStateText: {
    fontSize: 16,
    color: "#B0B0B0",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 24,
    fontFamily: getFont("regular"),
  },
  browseButton: {
    backgroundColor: "#008d95",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
  },
  browseButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },

  bottomSpacing: {
    height: 40,
  },
});

export default WavePassScreen;

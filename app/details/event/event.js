import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  Platform,
  SafeAreaView,
  StatusBar,
  Alert,
  Animated,
  PanResponder,
  Share,
  Modal,
  TextInput,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, SimpleLineIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as WebBrowser from "expo-web-browser";
import { useCart } from "../../../utilities/cartContext";
import { getFont } from "../../components/FontProvider";
import { useAlert } from "../../components/alerts";
import { useDominantColor, createTheme } from "../../../tools/colorExtract";
import apiService from "../../../utilities/apiService";
import TransparentSafeAreaView from "../../components/screen/TransparentSafeAreaView";
import PreviewPhotos from "../../popups/details/previewPhotos";
import GuestListPopup from "../../popups/details/guestList";
import SurfPostsPopup from "../../popups/details/surfPosts";
import ShareEventPopup from "../../popups/details/shareEvent";
import ProfilePopup from "../../popups/profile/profile";
import GetTicketsModal from "./GetTicketsModal";

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get("window");

export default function EventDetailsScreen({ route, navigation }) {
  const { eventId } = route.params;
  const insets = useSafeAreaInsets();
  const { showError } = useAlert();

  // Profile data for OTEL tracing
  const [profileData, setProfileData] = useState(null);

  // OTEL Tracing utility function
  const sendTrace = async (
    traceType,
    name,
    fromPage,
    toPage,
    attributes = {},
    userProfile = null,
  ) => {
    try {
      const trace = {
        type: traceType,
        name,
        timestamp: new Date().toISOString(),
        from_page: fromPage,
        to_page: toPage,
        latency_ms: Date.now() % 1000,
        user_id: userProfile?.username || null,
        attributes: {
          platform: Platform.OS,
          screen: "EventDetails",
          event_id: eventId,
          event_title: event?.title || "unknown",
          ...attributes,
        },
      };
      await apiService.social.tracing.sendTraceBatch([trace]);
    } catch (error) {
      console.warn("Failed to send trace:", error);
    }
  };

  const {
    addToCart,
    removeFromCart: removeFromPersistentCart,
    getCartItemsByEventId,
    getCartItemByTicketId,
    // Add global cart methods
    cart: globalCart,
    getCartItemCount: getGlobalCartItemCount,
    getCartTotal: getGlobalCartTotal,
  } = useCart();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showPhotosPopup, setShowPhotosPopup] = useState(false);
  const [showGuestListPopup, setShowGuestListPopup] = useState(false);
  const [photosExist, setPhotosExist] = useState(false);
  const [guestListExists, setGuestListExists] = useState(false);
  const [guestListPreview, setGuestListPreview] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [showProfilePopup, setShowProfilePopup] = useState(false);
  const [selectedProfileUsername, setSelectedProfileUsername] = useState("");
  const [isRSVPed, setIsRSVPed] = useState(false);
  const [rsvpLoading, setRsvpLoading] = useState(false);

  // Cart state management for paid events
  // ticketQuantities: Object mapping ticket IDs to their selected quantities
  const [ticketQuantities, setTicketQuantities] = useState({});

  // Coupon state management
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);

  // Checkout state management
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [showCheckoutCompletionPopup, setShowCheckoutCompletionPopup] =
    useState(false);
  const [showTicketPopup, setShowTicketPopup] = useState(false);

  // Surf posts state management
  const [showSurfPostsPopup, setShowSurfPostsPopup] = useState(false);
  const [surfPosts, setSurfPosts] = useState(null);
  const [surfPostsLoading, setSurfPostsLoading] = useState(false);
  const [surfPostsError, setSurfPostsError] = useState(null);

  // Top surf posts state management
  const [topSurfPosts, setTopSurfPosts] = useState([]);
  const [topSurfPostsLoading, setTopSurfPostsLoading] = useState(false);
  const [topSurfPostsError, setTopSurfPostsError] = useState(null);

  // Share popup state management
  const [showSharePopup, setShowSharePopup] = useState(false);

  // Crew buy state management
  const [userCrews, setUserCrews] = useState([]);
  const [crewsLoading, setCrewsLoading] = useState(false);
  const [showCrewBuyPopup, setShowCrewBuyPopup] = useState(false);
  const [crewCheckoutLoading, setCrewCheckoutLoading] = useState(false);

  // Extract dominant colors from the event header photo
  const colorData = useDominantColor(event?.header_photo, 0.8, 3);
  const theme = createTheme(colorData);

  // Animation value for swipe feedback
  const swipeOffset = useRef(new Animated.Value(0)).current;

  // Pan responder for swipe-to-go-back
  const panResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (evt, gestureState) => {
      // Only respond to horizontal swipes that start from the left edge
      return (
        gestureState.dx > 10 &&
        Math.abs(gestureState.dy) < 100 &&
        evt.nativeEvent.pageX < 50
      );
    },
    onPanResponderMove: (evt, gestureState) => {
      // Provide visual feedback during swipe
      if (gestureState.dx > 0) {
        swipeOffset.setValue(Math.min(gestureState.dx * 0.3, 100));
      }
    },
    onPanResponderRelease: (evt, gestureState) => {
      // If swipe distance is significant, go back
      if (gestureState.dx > 100) {
        navigation.goBack();
      } else {
        // Animate back to original position
        Animated.spring(swipeOffset, {
          toValue: 0,
          useNativeDriver: true,
        }).start();
      }
    },
  });

  // Load event details with direct API calls (no caching)
  const loadEventDetails = async () => {
    const startTime = Date.now();
    try {
      setLoading(true);
      setError(null);

      console.log("📅 Loading event details for eventId:", eventId);

      // Send data loading start trace
      sendTrace(
        "performance",
        "Event Details Load Start",
        "EventDetails",
        "EventDetails",
        {
          loading_type: "initial_load",
          has_cache: false,
        },
        profileData,
      );

      // Load event details
      const eventResponse = await apiService.explore.getEventDetails(eventId);
      console.log("🎉 Event Response:", JSON.stringify(eventResponse, null, 2));
      setEvent(eventResponse.event);

      // Load photos existence
      const photosResponse =
        await apiService.explore.doesBodyPhotosExist(eventId);
      console.log(
        "📸 Photos Response:",
        JSON.stringify(photosResponse, null, 2),
      );
      setPhotosExist(photosResponse.photos_exist || false);

      // Load guest list existence
      const guestListResponse =
        await apiService.explore.doesGuestListExist(eventId);
      console.log(
        "👥 Guest List Response:",
        JSON.stringify(guestListResponse, null, 2),
      );
      const guestListExists = guestListResponse.guestlist_exists || false;
      setGuestListExists(guestListExists);

      // Load guest list preview if guest list exists
      if (guestListExists) {
        const guestListPreviewResponse =
          await apiService.explore.getEventGuestListPreview(eventId);
        console.log(
          "👀 Guest List Preview Response:",
          JSON.stringify(guestListPreviewResponse, null, 2),
        );
        setGuestListPreview(guestListPreviewResponse);
      }

      // Load favorite status
      const favoriteResponse =
        await apiService.explore.eventIsFavorite(eventId);
      console.log(
        "❤️ Favorite Response:",
        JSON.stringify(favoriteResponse, null, 2),
      );
      setIsFavorite(favoriteResponse.isFavorite || false);

      // Log ticket information for paid events
      if (eventResponse.event?.ticketing?.toLowerCase() === "paid") {
        console.log("🎫 PAID EVENT DETECTED!");
        console.log("💰 Ticketing Status:", eventResponse.event.ticketing);
        console.log(
          "🎟️ Paid/Free Tickets:",
          JSON.stringify(eventResponse.event.paid_free_tickets, null, 2),
        );
        console.log(
          "🔢 Number of ticket options:",
          eventResponse.event.paid_free_tickets?.length || 0,
        );

        if (eventResponse.event.paid_free_tickets?.length > 0) {
          console.log("📋 Ticket Summary:");
          eventResponse.event.paid_free_tickets.forEach((ticket, index) => {
            console.log(
              `  ${index + 1}. ${ticket.ticket_name} - $${ticket.price} (Available: ${ticket.available_tickets})`,
            );
          });
        } else {
          console.log("⚠️ Paid event but no tickets available yet");
        }
      } else {
        console.log("🆓 FREE EVENT DETECTED!");
        console.log("💰 Ticketing Status:", eventResponse.event?.ticketing);
      }

      // Initialize ticket quantities for paid events
      if (
        eventResponse.event?.ticketing === "paid" &&
        eventResponse.event?.paid_free_tickets
      ) {
        const initialQuantities = {};
        eventResponse.event.paid_free_tickets.forEach((ticket) => {
          // Initialize quantities based on persistent cart or 0
          const existingCartItem = globalCart.find(
            (item) => item.ticketId === ticket.id,
          );
          initialQuantities[ticket.id] = existingCartItem?.quantity || 0;
        });
        console.log("🔢 Initial Ticket Quantities:", initialQuantities);
        setTicketQuantities(initialQuantities);
      }

      // Log coupon information for paid events with coupons activated
      if (
        eventResponse.event?.ticketing === "paid" &&
        eventResponse.event?.coupons_activated
      ) {
        console.log("🎫 Coupons activated for this event");
        console.log("🎫 Available coupons:", eventResponse.event.coupons || []);
      }

      console.log("✅ Event details loaded successfully!");

      // Send data loading success trace
      const endTime = Date.now();
      sendTrace(
        "performance",
        "Event Details Load Success",
        "EventDetails",
        "EventDetails",
        {
          loading_type: "initial_load",
          latency_ms: endTime - startTime,
          has_photos: photosExist,
          has_guest_list: guestListExists,
          event_ticketing: eventResponse.event?.ticketing,
          ticket_count: eventResponse.event?.paid_free_tickets?.length || 0,
        },
        profileData,
      );
    } catch (err) {
      console.error("❌ Error loading event details:", err);
      console.error("🚨 Error response:", err.response?.data);
      const errorMessage =
        err.response?.data?.error || "Failed to load event details";
      setError(errorMessage);
      showError("Error", errorMessage);

      // Send data loading error trace
      const endTime = Date.now();
      sendTrace(
        "error",
        "Event Details Load Failed",
        "EventDetails",
        "EventDetails",
        {
          loading_type: "initial_load",
          latency_ms: endTime - startTime,
          error_message: errorMessage,
          error_type: err.response?.status || "unknown",
        },
        profileData,
      );
    } finally {
      setLoading(false);
    }
  };

  // Load user crews
  const loadUserCrews = async () => {
    try {
      setCrewsLoading(true);
      console.log("👥 Loading user crews...");

      const crewsResponse = await apiService.social.getAllUserCrews();
      console.log("✅ User crews loaded:", crewsResponse);
      setUserCrews(crewsResponse.crews || []);
    } catch (err) {
      console.error("❌ Error loading user crews:", err);
      // Don't show error to user for crews, just log it
    } finally {
      setCrewsLoading(false);
    }
  };

  // Load top surf posts for the event
  const loadTopSurfPosts = async () => {
    try {
      setTopSurfPostsLoading(true);
      setTopSurfPostsError(null);
      console.log("🏄 Loading top surf posts for eventId:", eventId);

      const response = await apiService.social.surf.getTopSurfPosts(eventId);
      console.log("✅ Top surf posts loaded:", response);
      setTopSurfPosts(response.top_posts || []);
    } catch (err) {
      console.error("❌ Error loading top surf posts:", err);
      setTopSurfPostsError(
        err.response?.data?.error || "Failed to load surf posts",
      );
      // Don't show error to user for surf posts, just log it
    } finally {
      setTopSurfPostsLoading(false);
    }
  };

  // Load event details on component mount
  useEffect(() => {
    const fetchUserProfile = async () => {
      try {
        const data = await apiService.account.getUserProfileOverview();
        setProfileData(data);
      } catch (error) {
        console.warn("Failed to fetch user profile for tracing:", error);
      }
    };
    fetchUserProfile();

    // Send component mount trace
    sendTrace(
      "navigation",
      "EventDetails Screen Mount",
      "previous_screen",
      "EventDetails",
      {
        navigation_method: "route_params",
        has_event_id: !!eventId,
      },
      profileData,
    );

    loadEventDetails();
    loadUserCrews();
    loadTopSurfPosts();
  }, [eventId]);

  // Auto-remove tickets when user returns from browser
  useEffect(() => {
    // Auto-remove tickets when completion popup is shown (user returned from browser)
    if (showCheckoutCompletionPopup) {
      const currentEventCartItems = getCartItemsByEventId(eventId);
      currentEventCartItems.forEach((ticket) => {
        removeFromPersistentCart(ticket.ticketId);
      });
      console.log(
        "🗑️ Auto-removed",
        currentEventCartItems.length,
        "tickets for event",
        eventId,
        "after checkout completion",
      );
    }
  }, [showCheckoutCompletionPopup, eventId]);

  // Sync ticket quantities with global cart whenever cart changes
  useEffect(() => {
    console.log("🔄 useEffect triggered for ticket quantity sync", {
      hasEvent: !!event,
      hasTickets: !!event?.paid_free_tickets,
      ticketCount: event?.paid_free_tickets?.length || 0,
      isPaid: event?.ticketing === "paid",
      globalCartLength: globalCart.length,
      currentTicketQuantities: ticketQuantities,
    });

    if (event?.paid_free_tickets && event.ticketing === "paid") {
      const updatedQuantities = {};
      event.paid_free_tickets.forEach((ticket) => {
        // Find existing cart item directly from globalCart
        const existingCartItem = globalCart.find(
          (item) => item.ticketId === ticket.id,
        );
        updatedQuantities[ticket.id] = existingCartItem?.quantity || 0;

        console.log(`🎫 Ticket ${ticket.id} (${ticket.ticket_name}):`, {
          existingCartQuantity: existingCartItem?.quantity || 0,
          currentStateQuantity: ticketQuantities[ticket.id],
          newQuantity: updatedQuantities[ticket.id],
        });
      });

      console.log(
        "🔄 Syncing ticket quantities with global cart:",
        updatedQuantities,
      );
      setTicketQuantities(updatedQuantities);
    }
  }, [globalCart, event?.paid_free_tickets]);

  // Refresh function for retry button
  const fetchEventDetails = async () => {
    await loadEventDetails();
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "long",
      day: "numeric",
    });
  };

  const formatTime = (timeString) => {
    if (!timeString) return "";
    const time = new Date(`2000-01-01T${timeString}`);
    return time.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  const decodeHtmlEntities = (text) => {
    if (!text) return "";
    return text
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#x27;/g, "'")
      .replace(/&#x2F;/g, "/")
      .replace(/<[^>]*>/g, "") // Remove HTML tags
      .replace(/&nbsp;/g, " ");
  };

  // Function to get contrasting color for text
  const getContrastingColor = (backgroundColor) => {
    if (!backgroundColor) return "#fff";

    // Remove # if present
    const hex = backgroundColor.replace("#", "");

    // Convert to RGB
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);

    // Calculate luminance
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Return black for light colors, white for dark colors
    return luminance > 0.5 ? "#000" : "#fff";
  };

  const handleViewPhotos = () => {
    setShowPhotosPopup(true);
  };

  const handleClosePhotos = () => {
    setShowPhotosPopup(false);
  };

  const handleViewGuestList = () => {
    setShowGuestListPopup(true);
  };

  const handleCloseGuestList = () => {
    setShowGuestListPopup(false);
  };

  const handleViewHostProfile = () => {
    if (event?.host?.username) {
      setSelectedProfileUsername(event.host.username);
      setShowProfilePopup(true);
    }
  };

  const handleCloseProfilePopup = () => {
    setShowProfilePopup(false);
    setSelectedProfileUsername("");
  };

  const handleCloseCheckoutCompletionPopup = () => {
    setShowCheckoutCompletionPopup(false);
    // Navigate to explore page (home tab)
    navigation.switchToTab("home");
  };

  const handleViewMyTickets = () => {
    setShowCheckoutCompletionPopup(false);
    // Navigate to Tickets page
    navigation.navigate("Tickets");
  };

  const handleOpenTicketPopup = () => {
    setShowTicketPopup(true);
  };

  const handleCloseTicketPopup = () => {
    setShowTicketPopup(false);
  };

  const handleViewSurfPosts = () => {
    setShowSurfPostsPopup(true);
  };

  const handleCloseSurfPosts = () => {
    setShowSurfPostsPopup(false);
  };

  const handleViewSharePopup = () => {
    setShowSharePopup(true);
  };

  const handleCloseSharePopup = () => {
    setShowSharePopup(false);
  };

  const handleOpenCrewBuy = () => {
    console.log("🚀 handleOpenCrewBuy called");
    console.log("🎯 Current state:", {
      showCrewBuyPopup,
      showTicketPopup,
      userCrews: userCrews.length,
      crewsLoading,
    });

    // If ticket popup is open, close it first to prevent modal conflicts
    if (showTicketPopup) {
      console.log("🔄 Closing ticket popup first to prevent modal conflicts");
      setShowTicketPopup(false);
      // Add a small delay to allow the first modal to close properly
      setTimeout(() => {
        console.log("⏰ Opening crew buy popup after delay");
        setShowCrewBuyPopup(true);
      }, 100);
    } else {
      setShowCrewBuyPopup(true);
    }
    console.log("✅ Crew buy popup should be visible now");
  };

  const handleCloseCrewBuy = () => {
    setShowCrewBuyPopup(false);
  };

  const handleToggleFavorite = async () => {
    try {
      const newFavoriteStatus = !isFavorite;

      // Send interaction trace
      sendTrace(
        "interaction",
        "Toggle Event Favorite",
        "EventDetails",
        "EventDetails",
        {
          interaction_type: "favorite_toggle",
          action: newFavoriteStatus ? "add_favorite" : "remove_favorite",
          current_status: isFavorite,
          new_status: newFavoriteStatus,
        },
        profileData,
      );

      // Update UI optimistically
      setIsFavorite(newFavoriteStatus);

      // Call the API to toggle favorite status
      await apiService.explore.toggleFavorite(eventId);

      console.log(
        `Event ${newFavoriteStatus ? "added to" : "removed from"} favorites`,
      );
    } catch (err) {
      // Revert the optimistic update on error
      setIsFavorite(!isFavorite);

      console.error("Error toggling favorite status:", err);
      const errorMessage =
        err.response?.data?.error || "Failed to update favorite status";
      showError("Error", errorMessage);
    }
  };

  const handleRSVP = async () => {
    // Don't allow RSVP for past events
    if (isPastEvent()) {
      console.log("⏰ Cannot RSVP to past event");
      showError("Unable to RSVP", "This event has already ended.");

      // Send interaction trace for failed RSVP attempt
      sendTrace(
        "interaction",
        "RSVP Attempt Failed",
        "EventDetails",
        "EventDetails",
        {
          interaction_type: "rsvp_attempt",
          failure_reason: "past_event",
          is_past_event: true,
        },
        profileData,
      );
      return;
    }

    try {
      setRsvpLoading(true);

      // Send interaction trace for RSVP attempt
      sendTrace(
        "interaction",
        "RSVP Attempt",
        "EventDetails",
        "EventDetails",
        {
          interaction_type: "rsvp_start",
          event_ticketing: event?.ticketing,
          current_rsvp_status: isRSVPed,
        },
        profileData,
      );

      // Call the RSVP API endpoint
      const response = await apiService.explore.rsvp(eventId, true); // true for display_on_guestlist

      if (response.message) {
        setIsRSVPed(true);
        // Show success message
        console.log("RSVP successful:", response.message);

        // Send RSVP success trace
        sendTrace(
          "interaction",
          "RSVP Success",
          "EventDetails",
          "EventDetails",
          {
            interaction_type: "rsvp_success",
            event_ticketing: event?.ticketing,
            response_message: response.message,
          },
          profileData,
        );
        // You can add a success alert here if needed
      } else if (response.error) {
        console.error("RSVP error:", response.error);
        showError("RSVP Error", response.error);

        // Send RSVP error trace
        sendTrace(
          "error",
          "RSVP Error",
          "EventDetails",
          "EventDetails",
          {
            interaction_type: "rsvp_error",
            error_message: response.error,
            event_ticketing: event?.ticketing,
          },
          profileData,
        );
      }
    } catch (err) {
      console.error("Error RSVPing to event:", err);
      const errorMessage =
        err.response?.data?.error || "Failed to RSVP to event";
      showError("Error", errorMessage);
    } finally {
      setRsvpLoading(false);
    }
  };

  // Cart management functions - UPDATE THESE TO HANDLE GLOBAL CART
  const updateTicketQuantity = (ticketId, quantity) => {
    // Don't allow ticket quantity changes for past events
    if (isPastEvent()) {
      console.log("⏰ Cannot update ticket quantity for past event");
      return;
    }

    console.log("🔢 Updating ticket quantity:", { ticketId, quantity });

    // Update quantity state
    setTicketQuantities((prev) => ({
      ...prev,
      [ticketId]: quantity,
    }));

    // Find the ticket details
    const ticket = event?.paid_free_tickets?.find((t) => t.id === ticketId);
    if (!ticket) return;

    // Auto-update persistent cart based on quantity changes
    if (quantity === 0) {
      // Remove from persistent cart if quantity is 0
      console.log("🗑️ Auto-removing ticket from persistent cart:", ticketId);
      removeFromPersistentCart(ticketId);

      // Remove coupon if current event cart becomes empty (not global cart)
      const currentEventCartItems = getCartItemsByEventId(eventId);
      const newEventCartItems = currentEventCartItems.filter(
        (item) => item.ticketId !== ticketId,
      );
      if (newEventCartItems.length === 0 && appliedCoupon) {
        setAppliedCoupon(null);
        console.log("🎫 Coupon removed due to empty current event cart");
      }
    } else {
      // Add or update cart item in persistent cart
      console.log(
        "🛒 Auto-updating persistent cart for:",
        ticket.ticket_name,
        "quantity:",
        quantity,
      );

      const cartItem = {
        ticketId: ticket.id,
        ticketName: ticket.ticket_name,
        price: ticket.price,
        quantity: quantity,
        description: ticket.description || "",
        eventId: eventId,
        eventTitle: event?.title || "",
        eventDate: event?.date || "",
      };

      addToCart(cartItem);
    }
  };

  const removeFromLocalCart = (ticketId) => {
    console.log("🗑️ Removing ticket from cart via X button:", ticketId);

    // Set quantity to 0 which will automatically update the cart via updateTicketQuantity
    setTicketQuantities((prev) => ({
      ...prev,
      [ticketId]: 0,
    }));

    // Remove from persistent cart
    removeFromPersistentCart(ticketId);

    // Remove coupon if current event cart becomes empty (not global cart)
    const currentEventCartItems = getCartItemsByEventId(eventId);
    const newEventCartItems = currentEventCartItems.filter(
      (item) => item.ticketId !== ticketId,
    );
    if (newEventCartItems.length === 0 && appliedCoupon) {
      setAppliedCoupon(null);
      console.log("🎫 Coupon removed due to empty current event cart");
    }
  };

  // Keep existing event-specific functions for current event operations
  const getCartTotal = () => {
    const currentEventCartItems = getCartItemsByEventId(eventId);
    const total = currentEventCartItems.reduce(
      (total, item) => total + item.price * item.quantity,
      0,
    );
    console.log("💰 Current event cart total calculated:", total);
    return total;
  };

  const getCartItemCount = () => {
    const currentEventCartItems = getCartItemsByEventId(eventId);
    const count = currentEventCartItems.reduce(
      (total, item) => total + item.quantity,
      0,
    );
    console.log("📊 Current event cart item count:", count);
    return count;
  };

  // NEW: Get all cart items grouped by event
  const getCartItemsByEvent = () => {
    const cartByEvent = {};
    globalCart.forEach((item) => {
      if (!cartByEvent[item.eventId]) {
        cartByEvent[item.eventId] = {
          eventId: item.eventId,
          eventTitle: item.eventTitle,
          eventDate: item.eventDate,
          items: [],
        };
      }
      cartByEvent[item.eventId].items.push(item);
    });
    return cartByEvent;
  };

  // NEW: Check if global cart has items
  const hasGlobalCartItems = () => {
    return globalCart.length > 0;
  };

  // NEW: Helper function to get current quantity for a ticket with fallback
  const getCurrentTicketQuantity = (ticketId) => {
    // First try to get from state
    const stateQuantity = ticketQuantities[ticketId];

    // Fallback: get directly from cart
    const cartItem = globalCart.find((item) => item.ticketId === ticketId);
    const cartQuantity = cartItem?.quantity || 0;

    // Use state quantity if available, otherwise use cart quantity
    const finalQuantity =
      stateQuantity !== undefined ? stateQuantity : cartQuantity;

    console.log(`🔍 getCurrentTicketQuantity(${ticketId}):`, {
      stateQuantity,
      cartQuantity,
      finalQuantity,
      hasCartItem: !!cartItem,
      ticketQuantitiesState: ticketQuantities,
    });

    return finalQuantity;
  };

  const handleCheckout = async () => {
    // Don't allow checkout for past events
    if (isPastEvent()) {
      console.log("⏰ Cannot checkout for past event");
      Alert.alert(
        "Unable to Checkout",
        "This event has already ended. Tickets are no longer available for purchase.",
      );
      return;
    }

    console.log("🛒 Checkout initiated with global cart!");
    const currentEventCartItems = getCartItemsByEventId(eventId);
    const otherEventItems = globalCart.filter(
      (item) => item.eventId !== eventId,
    );
    const cartByEvent = getCartItemsByEvent();
    const eventCount = Object.keys(cartByEvent).length;

    console.log("📦 Global cart contents:", globalCart);
    console.log("📦 Current event cart contents:", currentEventCartItems);
    console.log("📦 Other events cart contents:", otherEventItems);
    console.log("🔢 Current event ticket quantities:", ticketQuantities);
    console.log("💰 Current event subtotal:", getCartTotal());
    console.log("💰 Global subtotal:", getGlobalCartTotal());
    console.log("🎫 Applied coupon:", appliedCoupon);
    console.log("💰 Discount amount:", getDiscountAmount());
    console.log("💰 Current event final total:", getDiscountedTotal());
    console.log("💰 Global final total:", getGlobalDiscountedTotal());
    console.log("🔢 Total items across all events:", getGlobalCartItemCount());
    console.log("🎪 Total events in cart:", eventCount);

    // Validate cart has items
    if (globalCart.length === 0) {
      Alert.alert(
        "Empty Cart",
        "Please add at least one ticket to your cart before checkout.",
      );
      return;
    }

    // Check if this is a multi-event cart
    if (eventCount > 1) {
      // Show multi-event checkout options
      Alert.alert(
        "Multi-Event Cart",
        `You have tickets from ${eventCount} different events in your cart. You can:\n\n• Checkout tickets for this event only\n• Remove items from other events first\n\nNote: Each event requires a separate checkout process.`,
        [
          {
            text: "Cancel",
            style: "cancel",
          },
          {
            text: "This Event Only",
            onPress: () => checkoutCurrentEventOnly(),
          },
        ],
      );
      return;
    }

    // Single event checkout - proceed normally
    await checkoutCurrentEventOnly();
  };

  const checkoutCurrentEventOnly = async () => {
    const currentEventCartItems = getCartItemsByEventId(eventId);

    // Validate current event has items
    if (currentEventCartItems.length === 0) {
      Alert.alert(
        "No Items for This Event",
        "Please add tickets for this event to checkout.",
      );
      return;
    }

    try {
      setCheckoutLoading(true);

      // Build cart data in the expected format for current event only
      const cartData = {};

      // Add ticket items to cart
      currentEventCartItems.forEach((item) => {
        cartData[`ticket_${item.ticketId}`] = {
          name: item.ticketName,
          price: item.price,
          quantity: item.quantity,
          eventId: eventId,
        };
      });

      // Add coupon if applied
      if (appliedCoupon) {
        cartData.coupon_code = appliedCoupon.code;
      }

      // Add discount if available (discount takes precedence over coupon)
      if (appliedCoupon && appliedCoupon.discount_percentage) {
        cartData.discount_percentage = appliedCoupon.discount_percentage;
      }

      console.log("🚀 Sending cart data to processCheckout:", cartData);

      // Call the processCheckout API
      const response = await apiService.explore.processCheckout(
        eventId,
        cartData,
      );

      console.log("✅ Checkout API response:", response);

      // Check if the response contains a checkout URL
      if (response.checkout_url) {
        console.log("🔗 Opening checkout URL:", response.checkout_url);
        // Open the checkout URL in the in-app browser
        await WebBrowser.openBrowserAsync(response.checkout_url);
        // Show completion popup after opening browser
        setShowCheckoutCompletionPopup(true);
      } else {
        console.error("❌ No checkout URL in response:", response);
        Alert.alert(
          "Error",
          "Unable to proceed to checkout. Please try again.",
        );
      }
    } catch (error) {
      console.error("❌ Checkout error:", error);
      const errorMessage =
        error.response?.data?.error ||
        "An error occurred during checkout. Please try again.";
      Alert.alert("Checkout Error", errorMessage);
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleCrewTicketPurchase = async (crew) => {
    try {
      console.log("🎫 Starting crew ticket purchase for crew:", crew);

      // Validate crew data
      if (!crew || !crew.crewId || !crew.name || !crew.member_count) {
        console.error("❌ Invalid crew data:", crew);
        showError("Invalid Crew", "Invalid crew data. Please try again.");
        return;
      }

      setCrewCheckoutLoading(true);
      console.log("🎫 Purchasing crew tickets for crew:", crew.name);

      // Get eligible tickets for crew purchase
      const eligibleTickets = getAllTickets().filter((ticket) =>
        isTicketAvailable(ticket),
      );

      if (eligibleTickets.length === 0) {
        showError(
          "No Crew Tickets",
          "No tickets are available for this event.",
        );
        return;
      }

      // For now, purchase the first eligible ticket for the crew
      // In a real implementation, you might want to let them choose the ticket type
      const selectedTicket = eligibleTickets[0];
      const discountedPrice =
        selectedTicket.price * (1 - getCrewDiscountPercentage() / 100);

      console.log("🔧 Crew purchase calculations:", {
        originalPrice: selectedTicket.price,
        discountPercentage: getCrewDiscountPercentage(),
        discountedPrice: discountedPrice,
        crewSize: crew.member_count,
        totalCost: (discountedPrice * crew.member_count).toFixed(2),
      });

      // Format data according to crew buy API specification
      const crewCartKey = `${selectedTicket.id}_crew_${crew.crewId}`;
      const crewTicketName = `${selectedTicket.ticket_name} (${crew.name})`;

      const checkoutData = {
        cart: {
          [crewCartKey]: {
            name: crewTicketName,
            price: discountedPrice,
            quantity: crew.member_count,
            ticketId: selectedTicket.id,
            crewId: crew.crewId,
            eventId: eventId,
          },
        },
      };

      console.log(
        "🚀 Crew checkout data (API spec format):",
        JSON.stringify(checkoutData, null, 2),
      );

      const response = await apiService.explore.processCheckout(
        eventId,
        checkoutData,
      );
      console.log("✅ Crew checkout successful:", response);

      if (response.checkout_url) {
        console.log("🌐 Opening crew checkout URL:", response.checkout_url);
        await WebBrowser.openBrowserAsync(response.checkout_url);
        setShowCheckoutCompletionPopup(true);
      }

      handleCloseCrewBuy();
    } catch (error) {
      console.error("❌ Crew checkout failed:", error);
      const errorMessage =
        error.response?.data?.error || "Failed to process crew checkout";
      showError("Crew Checkout Error", errorMessage);
    } finally {
      setCrewCheckoutLoading(false);
    }
  };

  // Coupon management functions
  const handleCouponSubmit = () => {
    setCouponError("");
    setCouponLoading(true);

    try {
      console.log("🎫 Applying coupon:", couponCode);

      if (!couponCode.trim()) {
        setCouponError("Please enter a coupon code");
        setCouponLoading(false);
        return;
      }

      // Check if coupon code matches any available coupons (case-insensitive)
      const matchingCoupon = event?.coupons?.find(
        (coupon) =>
          coupon.code.toLowerCase() === couponCode.trim().toLowerCase(),
      );

      if (matchingCoupon) {
        setAppliedCoupon(matchingCoupon);
        setCouponCode("");
        setCouponError("");
        console.log("✅ Coupon applied successfully:", matchingCoupon);
      } else {
        setCouponError(
          "Coupon not valid. Please check for typos or capitalization and try again.",
        );
        console.log("❌ Invalid coupon code:", couponCode);
      }
    } catch (error) {
      console.error("❌ Error applying coupon:", error);
      setCouponError(
        "An error occurred while applying the coupon. Please try again.",
      );
    } finally {
      setCouponLoading(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode("");
    setCouponError("");
    console.log("🗑️ Coupon removed");
  };

  const getDiscountAmount = () => {
    if (!appliedCoupon) return 0;
    const currentEventCartItems = getCartItemsByEventId(eventId);
    const subtotal = currentEventCartItems.reduce(
      (total, item) => total + item.price * item.quantity,
      0,
    );
    return subtotal * (appliedCoupon.discount_percentage / 100);
  };

  const getDiscountedTotal = () => {
    const currentEventCartItems = getCartItemsByEventId(eventId);
    const subtotal = currentEventCartItems.reduce(
      (total, item) => total + item.price * item.quantity,
      0,
    );
    return subtotal - getDiscountAmount();
  };

  // NEW: Get global discounted total (global subtotal minus current event discount)
  const getGlobalDiscountedTotal = () => {
    const globalSubtotal = getGlobalCartTotal();
    const discountAmount = getDiscountAmount(); // Only applies to current event
    return globalSubtotal - discountAmount;
  };

  // Check if event is paid
  const isPaidEvent = () => {
    const isEventPaid = event?.ticketing?.toLowerCase() === "paid";
    console.log("🎟️ isPaidEvent check:", {
      ticketing: event?.ticketing,
      ticketingLower: event?.ticketing?.toLowerCase(),
      hasTickets: event?.paid_free_tickets?.length > 0,
      result: isEventPaid,
    });
    return isEventPaid;
  };

  // Check if event is in the past
  const isPastEvent = () => {
    const isPast = event?.is_past_event === true;
    console.log("⏰ isPastEvent check:", {
      is_past_event: event?.is_past_event,
      result: isPast,
    });
    return isPast;
  };

  // Crew buy helper functions
  const isCrewBuyEnabled = () => {
    const enabled = event?.crew_buy_info?.crew_discount_enabled === true;
    console.log("🔍 isCrewBuyEnabled:", {
      enabled,
      crew_buy_info: event?.crew_buy_info,
      event_has_crew_discount: event?.crew_discount,
    });
    return enabled;
  };

  const getMinimumCrewSize = () => {
    return event?.crew_buy_info?.minimum_crew_size || 1;
  };

  const getCrewDiscountPercentage = () => {
    return event?.crew_buy_info?.crew_discount_percentage || 0;
  };

  const isCrewEligible = (crew) => {
    return crew.member_count >= getMinimumCrewSize();
  };

  // Get all tickets (including sold out ones)
  const getAllTickets = () => {
    if (!event?.paid_free_tickets || event.paid_free_tickets.length === 0) {
      console.log("❌ No tickets found, returning empty array");
      return [];
    }

    console.log("🎫 All tickets:", event.paid_free_tickets.length);
    event.paid_free_tickets.forEach((ticket, index) => {
      console.log(
        `  ${index + 1}. ${ticket.ticket_name} - Available Tickets: ${ticket.available_tickets}, Available Quantity: ${ticket.available_quantity}, Sold: ${ticket.sold_quantity}`,
      );
    });

    return event.paid_free_tickets;
  };

  // Check if a ticket is available for purchase
  const isTicketAvailable = (ticket) => {
    // If available_tickets field exists, use it (this is the most reliable)
    if (
      ticket.available_tickets !== undefined &&
      ticket.available_tickets !== null
    ) {
      return ticket.available_tickets > 0;
    }
    // Otherwise, fall back to calculating from available_quantity and sold_quantity
    if (ticket.available_quantity === null) {
      return true; // Unlimited tickets
    }
    return ticket.available_quantity > ticket.sold_quantity;
  };

  // Get dynamic ticket availability message and styling
  const getTicketAvailabilityDisplay = (ticket) => {
    let remaining = 0;

    // Calculate remaining tickets
    if (
      ticket.available_tickets !== undefined &&
      ticket.available_tickets !== null
    ) {
      remaining = ticket.available_tickets;
    } else if (
      ticket.available_quantity &&
      ticket.sold_quantity !== undefined
    ) {
      remaining = ticket.available_quantity - ticket.sold_quantity;
    } else if (ticket.available_quantity === null) {
      // Unlimited tickets
      return {
        message: "Available",
        style: styles.ticketAvailability,
      };
    }

    // Return appropriate message and styling based on availability
    if (remaining <= 0) {
      return {
        message: "Sold Out",
        style: styles.soldOutAvailability,
      };
    } else if (remaining <= 3) {
      return {
        message: `Last ${remaining} ticket${remaining === 1 ? "" : "s"}!`,
        style: styles.urgentAvailability,
      };
    } else if (remaining <= 10) {
      return {
        message: `Only ${remaining} left!`,
        style: styles.lowAvailability,
      };
    } else {
      return {
        message: `${remaining} remaining`,
        style: styles.ticketAvailability,
      };
    }
  };

  // Render ticket options for paid events
  const renderTicketOptions = () => {
    console.log("🎨 renderTicketOptions called");
    if (!isPaidEvent()) {
      console.log("❌ Not a paid event, skipping ticket options render");
      return null;
    }

    // Check if event is in the past
    if (isPastEvent()) {
      console.log("⏰ Past event, showing past event message");
      return (
        <View style={styles.ticketOptionsContainer}>
          <Text style={styles.sectionTitle}>Tickets</Text>
          <View
            style={[
              styles.ticketCard,
              { backgroundColor: `${theme.primary}15` },
            ]}
          >
            <Text style={styles.pastEventText}>
              This event has already ended. Tickets are no longer available for
              purchase.
            </Text>
          </View>
        </View>
      );
    }

    // Check if event has any tickets at all
    if (!event?.paid_free_tickets || event.paid_free_tickets.length === 0) {
      console.log("❌ Paid event but no tickets available yet");
      return (
        <View style={styles.ticketOptionsContainer}>
          <Text style={styles.sectionTitle}>Tickets</Text>
          <View
            style={[
              styles.ticketCard,
              { backgroundColor: `${theme.primary}15` },
            ]}
          >
            <Text style={styles.noTicketsText}>
              This event does not have any tickets yet. Check back later!
            </Text>
          </View>
        </View>
      );
    }

    const allTickets = getAllTickets();
    if (allTickets.length === 0) {
      console.log("❌ No tickets found");
      return (
        <View style={styles.ticketOptionsContainer}>
          <Text style={styles.sectionTitle}>Tickets</Text>
          <View
            style={[
              styles.ticketCard,
              { backgroundColor: `${theme.primary}15` },
            ]}
          >
            <Text style={styles.noTicketsText}>
              All tickets for this event are currently sold out or unavailable.
            </Text>
          </View>
        </View>
      );
    }

    console.log(
      "✅ Rendering ticket options for",
      allTickets.length,
      "tickets",
    );

    return (
      <View style={styles.ticketOptionsContainer}>
        <Text style={styles.sectionTitle}>Ticket Options</Text>
        {allTickets.map((ticket) => {
          const available = isTicketAvailable(ticket);
          return (
            <View
              key={ticket.id}
              style={[
                styles.ticketCard,
                { backgroundColor: `${theme.primary}15` },
                !available && styles.soldOutCard,
              ]}
            >
              <View style={styles.ticketHeader}>
                <View style={styles.ticketInfo}>
                  <Text
                    style={[
                      styles.ticketName,
                      !available && styles.soldOutText,
                    ]}
                  >
                    {ticket.ticket_name}
                    {!available && " - SOLD OUT"}
                  </Text>
                  <Text
                    style={[
                      styles.ticketPrice,
                      !available && styles.soldOutText,
                    ]}
                  >
                    ${ticket.price.toFixed(2)}
                  </Text>
                  {isCrewBuyEnabled() && (
                    <Text
                      style={[
                        styles.crewDiscountPrice,
                        !available && styles.soldOutText,
                      ]}
                    >
                      Crew Price: $
                      {(
                        ticket.price *
                        (1 - getCrewDiscountPercentage() / 100)
                      ).toFixed(2)}
                    </Text>
                  )}
                </View>
                <View style={styles.ticketActions}>
                  <View style={styles.quantitySelector}>
                    <TouchableOpacity
                      style={[
                        styles.quantityButton,
                        {
                          backgroundColor: available ? theme.primary : "#666",
                        },
                      ]}
                      onPress={() =>
                        available &&
                        updateTicketQuantity(
                          ticket.id,
                          Math.max(0, getCurrentTicketQuantity(ticket.id) - 1),
                        )
                      }
                      disabled={!available}
                    >
                      <Text
                        style={[
                          styles.quantityButtonText,
                          {
                            color: available
                              ? getContrastingColor(theme.primary)
                              : "#999",
                          },
                        ]}
                      >
                        -
                      </Text>
                    </TouchableOpacity>
                    <Text
                      style={[
                        styles.quantityText,
                        !available && styles.soldOutText,
                      ]}
                    >
                      {available ? getCurrentTicketQuantity(ticket.id) : 0}
                    </Text>
                    <TouchableOpacity
                      style={[
                        styles.quantityButton,
                        {
                          backgroundColor: available ? theme.primary : "#666",
                        },
                      ]}
                      onPress={() =>
                        available &&
                        updateTicketQuantity(
                          ticket.id,
                          getCurrentTicketQuantity(ticket.id) + 1,
                        )
                      }
                      disabled={!available}
                    >
                      <Text
                        style={[
                          styles.quantityButtonText,
                          {
                            color: available
                              ? getContrastingColor(theme.primary)
                              : "#999",
                          },
                        ]}
                      >
                        +
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {!available && (
                    <View style={styles.soldOutBadge}>
                      <Text style={styles.soldOutBadgeText}>Sold Out</Text>
                    </View>
                  )}
                </View>
              </View>
              {ticket.description && (
                <Text
                  style={[
                    styles.ticketDescription,
                    !available && styles.soldOutText,
                  ]}
                >
                  {ticket.description}
                </Text>
              )}
              {(() => {
                const availabilityDisplay =
                  getTicketAvailabilityDisplay(ticket);
                return (
                  <Text
                    style={[
                      availabilityDisplay.style,
                      !available && styles.soldOutText,
                    ]}
                  >
                    {availabilityDisplay.message}
                  </Text>
                );
              })()}
            </View>
          );
        })}

        {/* Crew Buy Section */}
        {isCrewBuyEnabled() && (
          <View style={styles.crewBuyContainer}>
            <View style={styles.crewBuyHeader}>
              <Text style={styles.crewBuyTitle}>Crew Buy</Text>
              <Text style={styles.crewBuySubtitle}>
                Get {getCrewDiscountPercentage()}% off when you purchase tickets
                for your entire crew (minimum {getMinimumCrewSize()} members)
              </Text>
            </View>
            <TouchableOpacity
              style={[
                styles.crewBuyButton,
                { backgroundColor: theme.primary },
                userCrews.length === 0 && styles.disabledButton,
              ]}
              onPress={userCrews.length > 0 ? handleOpenCrewBuy : null}
              disabled={userCrews.length === 0}
            >
              <Ionicons
                name="people"
                size={20}
                color={getContrastingColor(theme.primary)}
                style={styles.crewBuyIcon}
              />
              <Text
                style={[
                  styles.crewBuyButtonText,
                  {
                    color: getContrastingColor(theme.primary),
                  },
                ]}
              >
                {userCrews.length > 0
                  ? "Buy for Crew"
                  : "Join a Crew to Access"}
              </Text>
            </TouchableOpacity>
            {userCrews.length === 0 && (
              <Text style={styles.noCrewsHint}>
                You need to join a crew to access crew discounts. Find crews in
                the Social tab!
              </Text>
            )}
          </View>
        )}
      </View>
    );
  };

  // Render crew buy section only
  const renderCrewBuySection = () => {
    console.log("🎨 renderCrewBuySection called");

    // Only show if crew buy is enabled
    if (!isCrewBuyEnabled()) {
      console.log("❌ Crew buy not enabled, skipping render");
      return null;
    }

    console.log("✅ Rendering crew buy section");

    return (
      <View style={styles.crewBuyContainer}>
        <View style={styles.crewBuyHeader}>
          <Text style={styles.crewBuyTitle}>Crew Buy</Text>
          <Text style={styles.crewBuySubtitle}>
            Get {getCrewDiscountPercentage()}% off when you purchase tickets for
            your entire crew (minimum {getMinimumCrewSize()} members)
          </Text>
        </View>
        <TouchableOpacity
          style={[
            styles.crewBuyButton,
            { backgroundColor: theme.primary },
            userCrews.length === 0 && styles.disabledButton,
          ]}
          onPress={userCrews.length > 0 ? handleOpenCrewBuy : null}
          disabled={userCrews.length === 0}
        >
          <Ionicons
            name="people"
            size={20}
            color={getContrastingColor(theme.primary)}
            style={styles.crewBuyIcon}
          />
          <Text
            style={[
              styles.crewBuyButtonText,
              { color: getContrastingColor(theme.primary) },
            ]}
          >
            {userCrews.length > 0 ? "Buy for Crew" : "Join a Crew to Access"}
          </Text>
        </TouchableOpacity>
        {userCrews.length === 0 && (
          <Text style={styles.noCrewsHint}>
            You need to join a crew to access crew discounts. Find crews in the
            Social tab!
          </Text>
        )}
      </View>
    );
  };

  // Render cart summary - UPDATE TO SHOW GLOBAL CART
  const renderCartSummary = () => {
    console.log("🎨 renderCartSummary called");

    if (!isPaidEvent() || !hasGlobalCartItems() || isPastEvent()) {
      console.log(
        "❌ Not a paid event, empty global cart, or past event - skipping cart summary render",
      );
      return null;
    }

    console.log(
      "✅ Rendering global cart summary for",
      globalCart.length,
      "total items",
    );

    const cartByEvent = getCartItemsByEvent();
    const currentEventItems = getCartItemsByEventId(eventId);
    const globalSubtotal = getGlobalCartTotal();
    const globalDiscountAmount = getDiscountAmount(); // Only apply to current event
    const globalTotal = getGlobalDiscountedTotal();

    return (
      <View style={styles.cartSummaryContainer}>
        <Text style={styles.sectionTitle}>Cart Summary</Text>

        {/* Current Event Items First (if any) */}
        {currentEventItems.length > 0 && (
          <View style={styles.eventCartSection}>
            <Text style={styles.eventCartTitle}>This Event</Text>
            {currentEventItems.map((item) => (
              <View key={item.ticketId} style={styles.cartItem}>
                <View style={styles.cartItemInfo}>
                  <Text style={styles.cartItemName}>{item.ticketName}</Text>
                  <Text style={styles.cartItemDetails}>
                    ${item.price.toFixed(2)} x {item.quantity}
                  </Text>
                </View>
                <View style={styles.cartItemActions}>
                  <Text style={styles.cartItemTotal}>
                    ${(item.price * item.quantity).toFixed(2)}
                  </Text>
                  <TouchableOpacity
                    style={styles.removeButton}
                    onPress={() => removeFromLocalCart(item.ticketId)}
                  >
                    <Ionicons name="close-circle" size={20} color="#FF3B30" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Other Events Items */}
        {Object.values(cartByEvent).map((eventGroup) => {
          if (eventGroup.eventId === eventId) return null; // Skip current event (already shown above)

          return (
            <View key={eventGroup.eventId} style={styles.eventCartSection}>
              <Text style={styles.eventCartTitle}>
                {eventGroup.eventTitle}
                {eventGroup.eventDate && (
                  <Text style={styles.eventCartDate}>
                    {" "}
                    • {formatDate(eventGroup.eventDate)}
                  </Text>
                )}
              </Text>
              {eventGroup.items.map((item) => (
                <View key={item.ticketId} style={styles.cartItem}>
                  <View style={styles.cartItemInfo}>
                    <Text style={styles.cartItemName}>{item.ticketName}</Text>
                    <Text style={styles.cartItemDetails}>
                      ${item.price.toFixed(2)} x {item.quantity}
                    </Text>
                  </View>
                  <View style={styles.cartItemActions}>
                    <Text style={styles.cartItemTotal}>
                      ${(item.price * item.quantity).toFixed(2)}
                    </Text>
                    <TouchableOpacity
                      style={styles.removeButton}
                      onPress={() => removeFromPersistentCart(item.ticketId)}
                    >
                      <Ionicons name="close-circle" size={20} color="#FF3B30" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          );
        })}

        {/* Global Subtotal */}
        <View style={styles.cartSubtotal}>
          <Text style={styles.cartSubtotalText}>
            Subtotal: ${globalSubtotal.toFixed(2)}
          </Text>
        </View>

        {/* Applied Coupon (only for current event) */}
        {appliedCoupon && currentEventItems.length > 0 && (
          <View style={styles.appliedCouponContainer}>
            <View style={styles.appliedCouponInfo}>
              <Text style={styles.appliedCouponCode}>
                {appliedCoupon.code} (for this event)
              </Text>
              <Text style={styles.appliedCouponSavings}>
                -${globalDiscountAmount.toFixed(2)}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.removeButton}
              onPress={removeCoupon}
            >
              <Ionicons name="close-circle" size={20} color="#FF3B30" />
            </TouchableOpacity>
          </View>
        )}

        {/* Global Total */}
        <View style={styles.cartTotal}>
          <Text style={styles.cartTotalText}>
            Total: ${globalTotal.toFixed(2)}
          </Text>
        </View>
      </View>
    );
  };

  // Render coupon section
  const renderCouponSection = () => {
    if (!isPaidEvent() || !event?.coupons_activated || isPastEvent())
      return null;

    return (
      <View style={styles.couponContainer}>
        <Text style={styles.sectionTitle}>Coupon Code</Text>

        {!appliedCoupon ? (
          <View style={styles.couponInputContainer}>
            <TextInput
              style={styles.couponInput}
              placeholder="Enter coupon code"
              placeholderTextColor="#999"
              value={couponCode}
              onChangeText={setCouponCode}
              autoCapitalize="characters"
              autoCorrect={false}
            />
            <TouchableOpacity
              style={[
                styles.couponButton,
                { backgroundColor: theme.primary },
                couponLoading && styles.couponButtonDisabled,
              ]}
              onPress={handleCouponSubmit}
              disabled={couponLoading}
            >
              {couponLoading ? (
                <ActivityIndicator
                  size="small"
                  color={getContrastingColor(theme.primary)}
                />
              ) : (
                <Text
                  style={[
                    styles.couponButtonText,
                    {
                      color: getContrastingColor(theme.primary),
                    },
                  ]}
                >
                  Apply
                </Text>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.appliedCouponDisplay}>
            <View style={styles.appliedCouponBadge}>
              <Ionicons name="checkmark-circle" size={20} color="#34C759" />
              <Text style={styles.appliedCouponText}>
                {appliedCoupon.code} applied (
                {appliedCoupon.discount_percentage}% off)
              </Text>
            </View>
          </View>
        )}

        {couponError && <Text style={styles.couponError}>{couponError}</Text>}
      </View>
    );
  };



  // Render ticket options specifically for the popup (simplified version)
  const renderTicketOptionsForPopup = () => {
    if (isPastEvent()) {
      return (
        <View style={styles.ticketPopupSection}>
          <View
            style={[
              styles.ticketPopupCard,
              { backgroundColor: `${theme.primary}15` },
            ]}
          >
            <Text style={styles.pastEventText}>
              This event has already ended. Tickets are no longer available.
            </Text>
          </View>
        </View>
      );
    }

    if (!event?.paid_free_tickets || event.paid_free_tickets.length === 0) {
      return (
        <View style={styles.ticketPopupSection}>
          <View
            style={[
              styles.ticketPopupCard,
              { backgroundColor: `${theme.primary}15` },
            ]}
          >
            <Text style={styles.noTicketsText}>
              No tickets available yet. Check back later!
            </Text>
          </View>
        </View>
      );
    }

    const allTickets = getAllTickets();
    if (allTickets.length === 0) {
      return (
        <View style={styles.ticketPopupSection}>
          <View
            style={[
              styles.ticketPopupCard,
              { backgroundColor: `${theme.primary}15` },
            ]}
          >
            <Text style={styles.noTicketsText}>
              All tickets are currently sold out.
            </Text>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.ticketPopupSection}>
        {allTickets.map((ticket) => {
          const available = isTicketAvailable(ticket);
          const availabilityDisplay = getTicketAvailabilityDisplay(ticket);

          return (
            <View
              key={ticket.id}
              style={[
                styles.ticketPopupCard,
                { backgroundColor: `${theme.primary}10` },
                !available && styles.soldOutCard,
              ]}
            >
              <View style={styles.ticketPopupInfo}>
                <Text
                  style={[
                    styles.ticketPopupName,
                    !available && styles.soldOutText,
                  ]}
                >
                  {ticket.ticket_name}
                </Text>
                {ticket.description && (
                  <Text
                    style={[
                      styles.ticketPopupDescription,
                      !available && styles.soldOutText,
                    ]}
                  >
                    {ticket.description}
                  </Text>
                )}
                <Text
                  style={[
                    styles.ticketPopupPrice,
                    !available && styles.soldOutText,
                  ]}
                >
                  ${ticket.price.toFixed(2)}
                </Text>
                {available && (
                  <Text style={styles.ticketAvailabilityText}>
                    {availabilityDisplay.message}
                  </Text>
                )}
              </View>

              <View style={styles.ticketPopupActions}>
                {available ? (
                  <View style={styles.quantitySelector}>
                    <TouchableOpacity
                      style={[
                        styles.quantityButton,
                        {
                          backgroundColor: theme.primary,
                        },
                      ]}
                      onPress={() =>
                        updateTicketQuantity(
                          ticket.id,
                          Math.max(0, getCurrentTicketQuantity(ticket.id) - 1),
                        )
                      }
                    >
                      <Text
                        style={[
                          styles.quantityButtonText,
                          {
                            color: getContrastingColor(theme.primary),
                          },
                        ]}
                      >
                        -
                      </Text>
                    </TouchableOpacity>
                    <Text style={styles.quantityText}>
                      {getCurrentTicketQuantity(ticket.id)}
                    </Text>
                    <TouchableOpacity
                      style={[
                        styles.quantityButton,
                        {
                          backgroundColor: theme.primary,
                        },
                      ]}
                      onPress={() =>
                        updateTicketQuantity(
                          ticket.id,
                          getCurrentTicketQuantity(ticket.id) + 1,
                        )
                      }
                    >
                      <Text
                        style={[
                          styles.quantityButtonText,
                          {
                            color: getContrastingColor(theme.primary),
                          },
                        ]}
                      >
                        +
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.soldOutBadge}>
                    <Text style={styles.soldOutBadgeText}>Sold Out</Text>
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </View>
    );
  };

  // Render crew buy popup
  const renderCrewBuyPopup = () => {
    console.log("🎨 renderCrewBuyPopup called", {
      visible: showCrewBuyPopup,
      userCrewsCount: userCrews.length,
      crewsLoading,
    });

    return (
      <Modal
        visible={showCrewBuyPopup}
        transparent={true}
        animationType="slide"
        onRequestClose={handleCloseCrewBuy}
      >
        <View style={styles.ticketModalOverlay}>
          <TouchableOpacity
            style={styles.ticketModalBackdrop}
            activeOpacity={1}
            onPress={handleCloseCrewBuy}
          />
          <View style={styles.ticketModalContainer}>
            <View style={styles.ticketModalHeader}>
              <Text style={styles.ticketModalTitle}>Choose Your Crew</Text>
              <TouchableOpacity
                style={styles.ticketModalCloseButton}
                onPress={handleCloseCrewBuy}
              >
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.ticketModalContent}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.crewBuyModalSubtitle}>
                Select a crew to purchase discounted tickets for all members
              </Text>

              {crewsLoading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color={theme.primary} />
                  <Text style={styles.loadingText}>Loading your crews...</Text>
                </View>
              ) : userCrews.length === 0 ? (
                <View style={styles.noCrewsContainer}>
                  <Text style={styles.noCrewsText}>
                    You don't belong to any crews yet. Join a crew to access
                    crew discounts!
                  </Text>
                </View>
              ) : (
                userCrews.map((crew) => {
                  const isEligible = isCrewEligible(crew);
                  return (
                    <View
                      key={crew.crewId}
                      style={[
                        styles.crewCard,
                        !isEligible && styles.ineligibleCrewCard,
                      ]}
                    >
                      <View style={styles.crewInfo}>
                        <Text
                          style={[
                            styles.crewName,
                            !isEligible && styles.ineligibleText,
                          ]}
                        >
                          {crew.name}
                        </Text>
                        <Text
                          style={[
                            styles.crewMemberCount,
                            !isEligible && styles.ineligibleText,
                          ]}
                        >
                          {crew.member_count} members
                        </Text>
                        {!isEligible && (
                          <Text style={styles.ineligibleMessage}>
                            Not eligible (minimum {getMinimumCrewSize()} members
                            required)
                          </Text>
                        )}
                      </View>

                      {isEligible ? (
                        <TouchableOpacity
                          style={[
                            styles.buyCrewTicketButton,
                            {
                              backgroundColor: theme.primary,
                            },
                            crewCheckoutLoading && styles.disabledButton,
                          ]}
                          onPress={() => handleCrewTicketPurchase(crew)}
                          disabled={crewCheckoutLoading}
                        >
                          {crewCheckoutLoading ? (
                            <ActivityIndicator
                              size="small"
                              color={getContrastingColor(theme.primary)}
                            />
                          ) : (
                            <>
                              <Text
                                style={[
                                  styles.buyCrewTicketButtonText,
                                  {
                                    color: getContrastingColor(theme.primary),
                                  },
                                ]}
                              >
                                Buy Crew Tickets
                              </Text>
                              <Text
                                style={[
                                  styles.crewDiscountText,
                                  {
                                    color: getContrastingColor(theme.primary),
                                  },
                                ]}
                              >
                                {getCrewDiscountPercentage()}% off
                              </Text>
                            </>
                          )}
                        </TouchableOpacity>
                      ) : (
                        <View style={styles.ineligibleButton}>
                          <Text style={styles.ineligibleButtonText}>
                            Not Eligible
                          </Text>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  const renderLocation = () => {
    if (!event.location) return null;

    const {
      building_name,
      street,
      apt_suite_unit,
      city,
      state,
      zip_code,
      hide_address,
    } = event.location;

    if (hide_address) {
      return (
        <View style={styles.infoRow}>
          <Ionicons name="location-outline" size={20} color="#007AFF" />
          <Text style={styles.locationText}>Location provided upon RSVP</Text>
        </View>
      );
    }

    const addressParts = [building_name].filter(Boolean);

    return (
      <View style={styles.infoRow}>
        <Ionicons name="location-outline" size={20} color="#fff" />
        <View style={styles.infoTextContainer}>
          {addressParts.map((part, index) => (
            <Text key={index} style={styles.locationText}>
              {part}
            </Text>
          ))}
        </View>
      </View>
    );
  };

  const renderEventSurfPosts = () => {
    return (
      <View style={[styles.eventSurfPostsContainer]}>
        <View style={styles.surfPostsHeader}>
          <View style={styles.surfPostsTitleContainer}>
            <Text style={[styles.surfPostsTitle, { color: `#fff` }]}>
              What are people saying?
            </Text>
          </View>
        </View>

        {/* Loading State */}
        {topSurfPostsLoading && (
          <View style={styles.surfPostsLoadingContainer}>
            <ActivityIndicator size="small" color={theme.primary} />
            <Text style={styles.surfPostsLoadingText}>
              Loading surf posts...
            </Text>
          </View>
        )}

        {/* Error State */}
        {topSurfPostsError && !topSurfPostsLoading && (
          <View style={styles.surfPostsErrorContainer}>
            <Text style={styles.surfPostsErrorText}>
              Unable to load surf posts
            </Text>
          </View>
        )}

        {/* Top Surf Posts */}
        {!topSurfPostsLoading &&
          !topSurfPostsError &&
          topSurfPosts.length > 0 && (
            <View style={styles.topSurfPostsList}>
              {topSurfPosts.slice(0, 3).map((post, index) => (
                <View key={post.post_id} style={styles.surfPostPreview}>
                  <View style={styles.surfPostHeader}>
                    <Text style={styles.surfPostUsername}>
                      @{post.user.username}
                    </Text>
                    <View style={styles.surfPostScore}>
                      <Text
                        style={[
                          styles.surfPostScoreText,
                          { color: theme.primary },
                        ]}
                      >
                        {post.score}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.surfPostContent} numberOfLines={2}>
                    {post.content}
                  </Text>
                </View>
              ))}
            </View>
          )}

        {/* No Posts State */}
        {!topSurfPostsLoading &&
          !topSurfPostsError &&
          topSurfPosts.length === 0 && (
            <View style={styles.noSurfPostsContainer}>
              <Text style={styles.noSurfPostsText}>
                No one has posted about this event yet
              </Text>
            </View>
          )}

        {/* Be Nosy Button */}
        <TouchableOpacity
          onPress={handleViewSurfPosts}
          activeOpacity={0.7}
          style={styles.beNosyButton}
        >
          <Text
            style={[
              styles.surfPostsView,
              { color: getContrastingColor(theme.primary) },
            ]}
          >
            {topSurfPosts.length > 0 ? "See all posts" : "Be the first to post"}
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderHost = () => {
    if (!event.host) return null;

    return (
      <TouchableOpacity
        style={styles.hostContainer}
        onPress={handleViewHostProfile}
        activeOpacity={0.7}
      >
        <View style={styles.hostInfo}>
          <View style={styles.hostInfoContainer}>
            {event.host.profilePhoto ? (
              <Image
                source={{ uri: event.host.profilePhoto }}
                style={styles.hostPhoto}
              />
            ) : (
              <View style={styles.hostPhotoPlaceholder}>
                <Ionicons name="person" size={24} color="#666" />
              </View>
            )}
            <View style={styles.hostTextContainer}>
              <Text style={styles.hostName}>
                {event.host.first_name} {event.host.last_name}
              </Text>
              <Text style={styles.hostUsername}>@{event.host.username}</Text>
            </View>
          </View>
          <View style={styles.hostActionContainer}>
            <View
              style={[styles.hostActionButton]}
              onPress={(e) => {
                e.stopPropagation();
                // Handle follow functionality here
                console.log("Follow button pressed for:", event.host.username);
              }}
            >
              <SimpleLineIcons name="options" size={20} color={theme.primary} />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderGuestList = () => {
    // Only render if guest list exists and preview data is available
    if (
      !guestListExists ||
      !guestListPreview ||
      !guestListPreview.guests ||
      guestListPreview.guests.length === 0
    ) {
      return null;
    }

    // Get a random guest from the preview list
    const randomIndex = Math.floor(
      Math.random() * guestListPreview.guests.length,
    );
    const randomGuest = guestListPreview.guests[randomIndex];
    const othersCount = guestListPreview.total_guests - 1;

    return (
      <View
        style={[
          styles.guestListContainer,
          { backgroundColor: `${theme.primary}30` },
        ]}
      >
        <View style={styles.guestListHeader}>
          {/* Profile Pictures Row */}
          <View style={styles.profilePicturesRow}>
            {guestListPreview.guests.slice(0, 4).map((guest, index) => (
              <View
                key={guest.id}
                style={[
                  styles.guestProfilePicture,
                  { marginLeft: index > 0 ? -12 : 0 },
                ]}
              >
                {guest.profile_photo ? (
                  <Image
                    source={{
                      uri: guest.profile_photo,
                    }}
                    style={styles.guestProfileImage}
                  />
                ) : (
                  <View style={styles.guestProfilePlaceholder}>
                    <Ionicons name="person" size={16} color="#666" />
                  </View>
                )}
              </View>
            ))}
            {guestListPreview.total_guests > 4 && (
              <View style={[styles.guestProfilePicture, { marginLeft: -12 }]}>
                <View style={styles.guestProfileMore}>
                  <Text style={styles.guestProfileMoreText}>
                    +{guestListPreview.total_guests - 4}
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Guest Text */}
          <Text style={styles.guestListText}>
            {randomGuest.first_name} and {othersCount} others are going
          </Text>

          {/* See Who's Coming Link */}
          <TouchableOpacity onPress={handleViewGuestList}>
            <Text style={[styles.guestListView, { color: theme.primary }]}>
              See who's coming
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <TransparentSafeAreaView
        style={[
          styles.container,
          { paddingTop: insets.top, backgroundColor: theme.primary },
        ]}
      >
        <View style={styles.loadingContainer}>
          <ActivityIndicator
            size="large"
            color={getContrastingColor(theme.primary)}
          />
          <Text
            style={[
              styles.loadingText,
              { color: getContrastingColor(theme.primary) },
            ]}
          >
            Loading event details...
          </Text>
        </View>
      </TransparentSafeAreaView>
    );
  }

  if (error || !event) {
    return (
      <TransparentSafeAreaView
        style={[
          styles.container,
          { paddingTop: insets.top, backgroundColor: theme.primary },
        ]}
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons
              name="arrow-back"
              size={24}
              color={getContrastingColor(theme.primary)}
            />
          </TouchableOpacity>
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={60} color="#FF3B30" />
          <Text
            style={[
              styles.errorTitle,
              { color: getContrastingColor(theme.primary) },
            ]}
          >
            Event Not Found
          </Text>
          <Text
            style={[
              styles.errorText,
              { color: getContrastingColor(theme.primary) },
            ]}
          >
            {error || "This event could not be loaded. Please try again."}
          </Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={fetchEventDetails}
          >
            <Text
              style={[
                styles.retryButtonText,
                { color: getContrastingColor(theme.primary) },
              ]}
            >
              Try Again
            </Text>
          </TouchableOpacity>
        </View>
      </TransparentSafeAreaView>
    );
  }

  return (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [{ translateX: swipeOffset }],
        },
      ]}
      {...panResponder.panHandlers}
    >
      {/* Shadow overlay for swipe feedback */}
      <Animated.View
        style={[
          styles.shadowOverlay,
          {
            opacity: swipeOffset.interpolate({
              inputRange: [0, 100],
              outputRange: [0, 0.3],
              extrapolate: "clamp",
            }),
          },
        ]}
      />

      {/* Background Image (Blurred) */}
      {event.header_photo && (
        <View style={styles.backgroundContainer}>
          <Image
            source={{ uri: event.header_photo }}
            style={styles.backgroundImage}
            blurRadius={20}
          />
          <View style={styles.backgroundOverlay} />
        </View>
      )}

      {/* Back Button */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity
          style={[styles.backButton, { backgroundColor: theme.primary }]}
          onPress={() => navigation.goBack()}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color={getContrastingColor(theme.primary)}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Hero Image Container */}
        {event.header_photo && (
          <View style={styles.heroImageContainer}>
            <Image
              source={{ uri: event.header_photo }}
              style={styles.heroImage}
              resizeMode="cover"
            />
          </View>
        )}

        {/* Glassy Details Container */}
        <View style={styles.glassContainer}>
          {/* Title and Type */}
          <View style={styles.titleContainer}>
            <Text style={styles.eventTitle}>{event.title}</Text>
            {/* Host */}
            {renderHost()}
            <View style={styles.badgeContainer}>
              {event.event_type && (
                <View
                  style={[
                    styles.eventTypeContainer,
                    { backgroundColor: theme.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.eventType,
                      {
                        color: getContrastingColor(theme.primary),
                      },
                    ]}
                  >
                    {event.event_type}
                  </Text>
                </View>
              )}
              {isPastEvent() && (
                <View style={styles.pastEventBadge}>
                  <Text style={styles.pastEventBadgeText}>Event Ended</Text>
                </View>
              )}
            </View>
          </View>

          {/* Date and Time */}
          <View style={styles.infoRow}>
            <View style={styles.infoTextContainer}>
              <Text style={styles.infoText}>{formatDate(event.date)}</Text>
              <Text style={styles.infoText}>at</Text>
              {(event.start_time || event.end_time) && (
                <Text style={styles.infoText}>
                  {event.start_time && formatTime(event.start_time)}
                  {event.start_time && event.end_time && " - "}
                  {event.end_time && formatTime(event.end_time)}
                </Text>
              )}
            </View>
          </View>

          {/* Location */}
          {renderLocation()}

          {/* Guest List */}
          {renderGuestList()}

          {/* Description */}
          {event.description && (
            <View style={styles.descriptionContainer}>
              <Text style={styles.sectionTitle}>Description</Text>
              <Text style={styles.descriptionText}>
                {decodeHtmlEntities(event.description)}
              </Text>
            </View>
          )}

          {photosExist && (
            <View style={styles.eventPhotosContainer}>
              <View style={styles.eventPhotosHeader}>
                <TouchableOpacity
                  style={[
                    styles.viewPhotosButton,
                    { backgroundColor: theme.primary },
                  ]}
                  onPress={handleViewPhotos}
                >
                  <Text
                    style={[
                      styles.viewPhotosText,
                      {
                        color: getContrastingColor(theme.primary),
                      },
                    ]}
                  >
                    View Photos
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Surf Posts */}
          {renderEventSurfPosts()}
        </View>
      </ScrollView>

      {/* Bottom Action Buttons */}
      <View style={styles.rsvpContainer}>
        <TouchableOpacity
          style={[
            styles.favoriteButton,
            {
              backgroundColor: isFavorite ? "#FF1493" : theme.primary,
            },
          ]}
          onPress={handleToggleFavorite}
        >
          <Ionicons
            name={isFavorite ? "heart" : "heart-outline"}
            size={24}
            color={isFavorite ? "#fff" : getContrastingColor(theme.primary)}
          />
        </TouchableOpacity>

        {isPaidEvent() ? (
          // For paid events, show "Get Tickets" button with global cart info
          !isPastEvent() ? (
            <TouchableOpacity
              style={[
                styles.rsvpButton,
                {
                  backgroundColor: theme.primary,
                  shadowColor: theme.primary,
                },
              ]}
              onPress={handleOpenTicketPopup}
            >
              <Text
                style={[
                  styles.rsvpButtonText,
                  {
                    color: getContrastingColor(theme.primary),
                  },
                ]}
              >
                Get Tickets
              </Text>
              {hasGlobalCartItems() && (
                <Text
                  style={[
                    styles.rsvpButtonSubtext,
                    {
                      color: getContrastingColor(theme.primary),
                    },
                  ]}
                >
                  ${getGlobalCartTotal().toFixed(2)} in cart
                </Text>
              )}
            </TouchableOpacity>
          ) : (
            // Show disabled state for past events
            <TouchableOpacity
              style={[
                styles.rsvpButton,
                {
                  backgroundColor: "rgba(255, 255, 255, 0.1)",
                  shadowColor: "transparent",
                },
              ]}
              disabled={true}
            >
              <Text style={[styles.rsvpButtonText, { color: "#666" }]}>
                Event has ended
              </Text>
            </TouchableOpacity>
          )
        ) : (
          // For free events, show RSVP button
          <TouchableOpacity
            style={[
              styles.rsvpButton,
              {
                backgroundColor: isPastEvent()
                  ? "rgba(255, 255, 255, 0.1)"
                  : isRSVPed
                    ? "#34C759"
                    : theme.primary,
                shadowColor: isPastEvent() ? "transparent" : theme.primary,
              },
            ]}
            onPress={handleRSVP}
            disabled={rsvpLoading || isPastEvent()}
          >
            {rsvpLoading ? (
              <ActivityIndicator
                size="small"
                color={getContrastingColor(theme.primary)}
              />
            ) : (
              <Text
                style={[
                  styles.rsvpButtonText,
                  {
                    color: isPastEvent()
                      ? "#666"
                      : getContrastingColor(theme.primary),
                  },
                ]}
              >
                {isPastEvent()
                  ? "Event has ended"
                  : isRSVPed
                    ? "RSVP'd"
                    : "RSVP"}
              </Text>
            )}
          </TouchableOpacity>
        )}

        <TouchableOpacity
          id="share-button"
          style={[styles.favoriteButton, { backgroundColor: theme.primary }]}
          onPress={handleViewSharePopup}
        >
          <Ionicons
            name="paper-plane"
            size={24}
            color={getContrastingColor(theme.primary)}
          />
        </TouchableOpacity>
      </View>

      {/* Photos Popup */}
      <PreviewPhotos
        visible={showPhotosPopup}
        onClose={handleClosePhotos}
        eventId={eventId}
        eventTitle={event?.title}
        headerPhoto={event?.header_photo}
      />

      {/* Guest List Popup */}
      <GuestListPopup
        visible={showGuestListPopup}
        onClose={handleCloseGuestList}
        eventId={eventId}
        eventTitle={event?.title}
        headerPhoto={event?.header_photo}
      />

      {/* Surf Posts Popup */}
      <SurfPostsPopup
        visible={showSurfPostsPopup}
        onClose={handleCloseSurfPosts}
        eventId={eventId}
        eventTitle={event?.title}
        headerPhoto={event?.header_photo}
      />

      {/* Share Event Popup */}
      <ShareEventPopup
        visible={showSharePopup}
        onClose={handleCloseSharePopup}
        eventId={eventId}
        eventTitle={event?.title}
        headerPhoto={event?.header_photo}
        navigation={navigation}
      />

      {/* Profile Popup */}
      <ProfilePopup
        visible={showProfilePopup}
        onClose={handleCloseProfilePopup}
        username={selectedProfileUsername}
        navigation={navigation}
      />

      {/* Ticket Popup */}
      <GetTicketsModal
        visible={showTicketPopup}
        onClose={handleCloseTicketPopup}
        theme={theme}
        getContrastingColor={getContrastingColor}
        isPaidEvent={isPaidEvent}
        hasGlobalCartItems={hasGlobalCartItems}
        getGlobalCartTotal={getGlobalCartTotal}
        getDiscountAmount={getDiscountAmount}
        getGlobalDiscountedTotal={getGlobalDiscountedTotal}
        getGlobalCartItemCount={getGlobalCartItemCount}
        getCartItemsByEvent={getCartItemsByEvent}
        renderCrewBuySection={renderCrewBuySection}
        isCrewBuyEnabled={isCrewBuyEnabled}
        renderTicketOptionsForPopup={renderTicketOptionsForPopup}
        renderCouponSection={renderCouponSection}
        renderCartSummary={renderCartSummary}
        handleCheckout={handleCheckout}
        checkoutLoading={checkoutLoading}
      />

      {/* Crew Buy Popup */}
      {renderCrewBuyPopup()}

      {/* Checkout Completion Popup */}
      <Modal
        visible={showCheckoutCompletionPopup}
        transparent={true}
        animationType="fade"
        onRequestClose={handleCloseCheckoutCompletionPopup}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalContent}>
              <View style={styles.modalIcon}>
                <Ionicons name="globe-outline" size={48} color="#008d95" />
              </View>
              <Text style={styles.modalTitle}>
                Complete Checkout in Browser
              </Text>
              <Text style={styles.modalMessage}>
                Your browser has been opened to complete the checkout process.
                When you're done, you can view your ticket in the app!
              </Text>
              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={[styles.modalButton, styles.secondaryButton]}
                  onPress={handleCloseCheckoutCompletionPopup}
                >
                  <Text
                    style={[styles.modalButtonText, styles.secondaryButtonText]}
                  >
                    Continue Exploring
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalButton, styles.primaryButton]}
                  onPress={handleViewMyTickets}
                >
                  <Ionicons
                    name="ticket-outline"
                    size={18}
                    color="#fff"
                    style={styles.buttonIcon}
                  />
                  <Text style={styles.modalButtonText}>My Tickets</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  backgroundContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: SCREEN_HEIGHT,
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
    backgroundColor: "rgba(0, 0, 0, 0.7)",
  },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    flex: 1,
    zIndex: 5,
  },
  scrollContent: {
    paddingTop: 120,
  },
  glassContainer: {
    backgroundColor: "rgba(0, 0, 0, 0)",
    borderRadius: 25,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    padding: 24,
    paddingBottom: 150,
    marginTop: 20,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
    backdropFilter: "blur(20px)",
    bottom: 0,
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
  titleContainer: {
    marginBottom: 20,
  },
  eventTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    lineHeight: 34,
    marginBottom: 12,
  },
  eventTypeContainer: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  eventType: {
    fontSize: 14,
    fontFamily: getFont("medium"),
    fontWeight: "600",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 12,
  },
  infoTextContainer: {
    flex: 1,
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  infoText: {
    fontSize: 15,
    color: "#fff",
    fontFamily: getFont("bold"),
    fontWeight: "100",
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
  },
  infoSubText: {
    fontSize: 16,
    color: "#999",
    fontFamily: getFont("regular"),
  },
  ticketingBadge: {
    fontSize: 16,
    fontFamily: getFont("semibold"),
    fontWeight: "600",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  freeBadge: {
    backgroundColor: "rgba(52, 199, 89, 0.2)",
    color: "#34C759",
  },
  paidBadge: {
    backgroundColor: "rgba(255, 59, 48, 0.2)",
    color: "#FF3B30",
  },
  locationText: {
    fontSize: 16,
    color: "#fff",
    fontFamily: getFont("regular"),
    lineHeight: 22,
  },
  descriptionContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 12,
  },
  descriptionText: {
    fontSize: 16,
    color: "#ccc",
    fontFamily: getFont("regular"),
    lineHeight: 24,
  },
  photosContainer: {
    marginBottom: 24,
  },
  eventPhotosContainer: {
    width: "100%",
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  sneakPeekText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("medium"),
    textDecorationLine: "underline",
  },
  viewPhotosButton: {
    padding: 14,
    borderRadius: 27,
    flex: 0.2,
    alignItems: "center",
    justifyContent: "center",
  },
  viewPhotosText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("medium"),
  },
  photosScroll: {
    marginTop: 12,
  },
  eventPhoto: {
    width: 200,
    height: 150,
    borderRadius: 12,
    marginRight: 12,
    resizeMode: "cover",
  },
  crewDiscountContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  crewDiscountTextContainer: {
    flex: 1,
  },
  crewDiscountTitle: {
    fontSize: 16,
    fontWeight: "600",
    fontFamily: getFont("semibold"),
    marginBottom: 4,
  },
  crewDiscountText: {
    fontSize: 14,
    color: "#999",
    fontFamily: getFont("regular"),
  },
  rsvpContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
    paddingBottom: 40,
    zIndex: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  favoriteButton: {
    padding: 10,
    borderRadius: 27,
    flex: 0.2,
    alignItems: "center",
    justifyContent: "center",
  },
  rsvpButton: {
    paddingVertical: 16,
    borderRadius: 27,
    alignItems: "center",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 10,
    flex: 0.6,
  },
  rsvpButtonText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  rsvpButtonSubtext: {
    fontSize: 14,
    fontFamily: getFont("medium"),
    opacity: 0.8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontSize: 16,
    color: "#999",
    fontFamily: getFont("regular"),
    marginTop: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 16,
    color: "#999",
    fontFamily: getFont("regular"),
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 24,
  },
  retryButton: {
    backgroundColor: "#007AFF",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  retryButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#fff",
    fontFamily: getFont("semibold"),
  },
  hostContainer: {
    marginBottom: 24,
  },
  hostInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  hostInfoContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  hostActionContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  hostActionButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
  },
  hostActionText: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  hostPhoto: {
    width: 40,
    height: 40,
    borderRadius: 20,
    resizeMode: "cover",
  },
  hostPhotoPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#666",
    justifyContent: "center",
    alignItems: "center",
  },
  hostTextContainer: {
    flex: 1,
  },
  hostName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  hostUsername: {
    fontSize: 14,
    color: "#999",
    fontFamily: getFont("regular"),
  },
  campusManagerBadge: {
    backgroundColor: "rgba(0, 122, 255, 0.2)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  campusManagerText: {
    fontSize: 12,
    color: "#007AFF",
    fontFamily: getFont("medium"),
  },
  guestListContainer: {
    marginBottom: 24,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
    backdropFilter: "blur(20px)",
  },
  guestListHeader: {
    flexDirection: "column",
    alignItems: "center",
    gap: 12,
  },
  guestListText: {
    fontSize: 16,
    color: "#fff",
    fontFamily: getFont("medium"),
    flex: 1,
  },
  guestListView: {
    fontSize: 14,
    textDecorationLine: "underline",
    fontFamily: getFont("bold"),
  },
  shadowOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.3)",
  },
  profilePicturesRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  guestProfilePicture: {
    width: 60,
    height: 60,
    borderRadius: 30,
    overflow: "hidden",
  },
  guestProfileImage: {
    width: "100%",
    height: "100%",
    borderRadius: 14,
    resizeMode: "cover",
  },
  guestProfilePlaceholder: {
    width: "100%",
    height: "100%",
    borderRadius: 14,
    backgroundColor: "#333",
    justifyContent: "center",
    alignItems: "center",
  },
  guestProfileMore: {
    width: "100%",
    height: "100%",
    borderRadius: 14,
    backgroundColor: "#666",
    justifyContent: "center",
    alignItems: "center",
  },
  guestProfileMoreText: {
    fontSize: 10,
    color: "#fff",
    fontFamily: getFont("bold"),
    fontWeight: "600",
  },
  eventSurfPostsContainer: {
    marginTop: 35,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
    backdropFilter: "blur(20px)",
    width: "100%",
    gap: 12,
  },
  surfPostsHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "flex-start",
    marginBottom: 8,
  },
  surfPostsTitleContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "flex-start",
    flex: 1,
  },
  surfPostsTitle: {
    fontSize: 18,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
    textAlign: "left",
  },
  surfPostsView: {
    fontSize: 14,
    fontFamily: getFont("medium"),
    textDecorationLine: "underline",
  },
  surfPostsSubtext: {
    fontSize: 14,
    fontFamily: getFont("regular"),
    lineHeight: 20,
  },
  // New top surf posts styles
  surfPostsLoadingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
  },
  surfPostsLoadingText: {
    fontSize: 14,
    color: "#ccc",
    fontFamily: getFont("regular"),
  },
  surfPostsErrorContainer: {
    paddingVertical: 16,
    alignItems: "center",
  },
  surfPostsErrorText: {
    fontSize: 14,
    color: "#999",
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
  topSurfPostsList: {
    gap: 12,
    marginBottom: 8,
    width: "100%",
  },
  surfPostPreview: {
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderRadius: 16,
    padding: 25,
    borderWidth: 1,
    width: "100%",
    borderColor: "rgba(255, 255, 255, 0)",
  },
  surfPostHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  surfPostUsername: {
    fontSize: 14,
    fontWeight: "600",
    color: "#fff",
    fontFamily: getFont("semibold"),
  },
  surfPostScore: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  surfPostScoreText: {
    fontSize: 12,
    fontWeight: "600",
    fontFamily: getFont("semibold"),
  },
  surfPostContent: {
    fontSize: 14,
    color: "#ccc",
    fontFamily: getFont("regular"),
    lineHeight: 18,
  },
  noSurfPostsContainer: {
    paddingVertical: 16,
    alignItems: "center",
  },
  noSurfPostsText: {
    fontSize: 14,
    color: "#999",
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
  beNosyButton: {
    marginTop: 8,
    alignSelf: "flex-end",
  },
  heroImageContainer: {
    width: SCREEN_WIDTH * 0.85,
    height: SCREEN_WIDTH * 0.85,
    alignSelf: "center",
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 15,
    marginBottom: 10,
  },
  heroImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  ticketOptionsContainer: {
    marginBottom: 24,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
    backdropFilter: "blur(20px)",
  },
  ticketCard: {
    padding: 24,
    borderRadius: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
    backdropFilter: "blur(20px)",
  },
  ticketHeader: {
    flexDirection: "column",
    marginBottom: 20,
  },
  ticketInfo: {
    flex: 1,
    marginBottom: 20,
    alignItems: "center",
    textAlign: "center",
  },
  ticketName: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 8,
    textAlign: "center",
    lineHeight: 28,
  },
  ticketPrice: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    textAlign: "center",
    marginBottom: 4,
  },
  crewDiscountPrice: {
    fontSize: 14,
    color: "#008d95",
    fontFamily: getFont("semiBold"),
    textAlign: "center",
    marginTop: 4,
    fontWeight: "600",
  },
  ticketActions: {
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  quantitySelector: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderRadius: 16,
    padding: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    alignSelf: "center",
  },
  quantityButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    minWidth: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  quantityButtonText: {
    fontSize: 18,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
    textAlign: "center",
    lineHeight: 18,
  },
  quantityText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    paddingHorizontal: 16,
    minWidth: 50,
    textAlign: "center",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    overflow: "hidden",
  },
  addToCartButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
  },
  addToCartText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("medium"),
  },
  ticketDescription: {
    fontSize: 14,
    color: "#ccc",
    fontFamily: getFont("regular"),
    marginBottom: 12,
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 16,
  },
  ticketAvailability: {
    fontSize: 13,
    color: "#fff",
    fontFamily: getFont("medium"),
    textAlign: "center",
    marginTop: 8,
    opacity: 0.8,
  },
  lowAvailability: {
    fontSize: 13,
    color: "#FF9F0A",
    fontFamily: getFont("medium"),
    textAlign: "center",
    marginTop: 8,
    opacity: 0.9,
  },
  urgentAvailability: {
    fontSize: 13,
    color: "#FF3B30",
    fontFamily: getFont("bold"),
    textAlign: "center",
    marginTop: 8,
    opacity: 1,
  },
  soldOutAvailability: {
    fontSize: 13,
    color: "#666",
    fontFamily: getFont("medium"),
    textAlign: "center",
    marginTop: 8,
    opacity: 0.8,
  },
  noTicketsText: {
    fontSize: 16,
    color: "#999",
    fontFamily: getFont("regular"),
    textAlign: "center",
    padding: 20,
    lineHeight: 22,
  },
  cartSummaryContainer: {
    marginBottom: 24,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
    backdropFilter: "blur(20px)",
  },
  cartItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  cartItemInfo: {
    flex: 1,
  },
  cartItemName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 4,
  },
  cartItemDetails: {
    fontSize: 14,
    color: "#999",
    fontFamily: getFont("regular"),
  },
  cartItemActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  cartItemTotal: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  removeButton: {
    padding: 4,
  },
  cartTotal: {
    marginTop: 16,
    alignItems: "flex-end",
  },
  cartTotalText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  cartSubtotal: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.1)",
    alignItems: "flex-end",
  },
  cartSubtotalText: {
    fontSize: 16,
    color: "#ccc",
    fontFamily: getFont("medium"),
  },
  appliedCouponContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: "rgba(52, 199, 89, 0.1)",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(52, 199, 89, 0.3)",
  },
  appliedCouponInfo: {
    flex: 1,
  },
  appliedCouponCode: {
    fontSize: 14,
    color: "#34C759",
    fontFamily: getFont("medium"),
    marginBottom: 2,
  },
  appliedCouponSavings: {
    fontSize: 16,
    color: "#34C759",
    fontFamily: getFont("bold"),
  },
  // Coupon Section Styles
  couponContainer: {
    marginBottom: 24,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
    backdropFilter: "blur(20px)",
  },
  couponInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  couponInput: {
    flex: 1,
    height: 50,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    color: "#fff",
    fontFamily: getFont("regular"),
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  couponButton: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 80,
  },
  couponButtonDisabled: {
    opacity: 0.6,
  },
  couponButtonText: {
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  couponError: {
    fontSize: 14,
    color: "#FF3B30",
    fontFamily: getFont("regular"),
    marginTop: 12,
    textAlign: "center",
  },
  appliedCouponDisplay: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "rgba(52, 199, 89, 0.1)",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(52, 199, 89, 0.3)",
  },
  appliedCouponBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  appliedCouponText: {
    fontSize: 16,
    color: "#34C759",
    fontFamily: getFont("medium"),
  },
  removeCouponButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: "rgba(255, 59, 48, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(255, 59, 48, 0.3)",
  },
  removeCouponText: {
    fontSize: 14,
    color: "#FF3B30",
    fontFamily: getFont("medium"),
  },
  // Sold out styles
  soldOutCard: {
    opacity: 0.6,
    backgroundColor: "rgba(128, 128, 128, 0.1)",
  },
  soldOutText: {
    color: "#999",
  },
  soldOutBadge: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    backgroundColor: "rgba(255, 59, 48, 0.15)",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 59, 48, 0.4)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#FF3B30",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  soldOutBadgeText: {
    fontSize: 16,
    color: "#FF3B30",
    fontFamily: getFont("bold"),
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: 0.5,
  },
  // Checkout Completion Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContainer: {
    backgroundColor: "rgba(28, 28, 30, 0.95)",
    borderRadius: 20,
    padding: 24,
    width: "90%",
    maxWidth: 320,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  modalContent: {
    alignItems: "center",
  },
  modalIcon: {
    marginBottom: 20,
    padding: 16,
    backgroundColor: "rgba(0, 141, 149, 0.1)",
    borderRadius: 50,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    textAlign: "center",
    marginBottom: 12,
  },
  modalMessage: {
    fontSize: 16,
    color: "#ccc",
    fontFamily: getFont("regular"),
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 24,
  },
  modalButtons: {
    flexDirection: "column",
    gap: 12,
    width: "100%",
  },
  modalButton: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  primaryButton: {
    backgroundColor: "#008d95",
  },
  secondaryButton: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  secondaryButtonText: {
    color: "#ccc",
  },
  buttonIcon: {
    marginRight: 4,
  },
  pastEventText: {
    fontSize: 16,
    color: "#999",
    fontFamily: getFont("regular"),
    textAlign: "center",
    padding: 20,
    lineHeight: 22,
  },
  pastEventBadge: {
    backgroundColor: "rgba(255, 59, 48, 0.2)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  pastEventBadgeText: {
    fontSize: 12,
    color: "#FF3B30",
    fontFamily: getFont("bold"),
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: 0.5,
  },
  badgeContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  // Ticket popup modal styles
  ticketModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    justifyContent: "flex-end",
  },
  ticketModalBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  ticketModalContainer: {
    backgroundColor: "rgba(28, 28, 30, 0.98)",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    height: "85%",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: -10,
    },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 20,
  },
  ticketModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
  },
  ticketModalTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  ticketModalCloseButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  ticketModalContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  ticketModalFooter: {
    padding: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.08)",
    backgroundColor: "rgba(28, 28, 30, 1)",
  },
  ticketModalCheckoutButton: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  ticketModalCheckoutButtonText: {
    fontSize: 18,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
    marginBottom: 2,
  },
  ticketModalCheckoutButtonSubtext: {
    fontSize: 14,
    fontFamily: getFont("medium"),
    opacity: 0.8,
  },
  ticketModalEmptyState: {
    paddingVertical: 20,
    alignItems: "center",
  },
  ticketModalEmptyText: {
    fontSize: 16,
    color: "#999",
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
  // Ticket popup section styles
  ticketPopupSection: {
    marginBottom: 24,
  },
  ticketPopupCard: {
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  ticketPopupInfo: {
    marginBottom: 16,
  },
  ticketPopupName: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 8,
    lineHeight: 24,
  },
  ticketPopupDescription: {
    fontSize: 14,
    color: "#ccc",
    fontFamily: getFont("regular"),
    lineHeight: 18,
    marginBottom: 10,
  },
  ticketPopupPrice: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 6,
  },
  ticketAvailabilityText: {
    fontSize: 14,
    color: "#999",
    fontFamily: getFont("medium"),
    opacity: 0.8,
  },
  ticketPopupActions: {
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  eventCartSection: {
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.05)",
  },
  eventCartTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 8,
    opacity: 0.9,
  },
  eventCartDate: {
    fontSize: 12,
    color: "#999",
    fontFamily: getFont("regular"),
    fontWeight: "normal",
  },

  // Crew Buy Styles
  crewBuyContainer: {
    marginTop: 20,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  crewBuyHeader: {
    marginBottom: 12,
  },
  crewBuyTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 8,
  },
  crewBuySubtitle: {
    fontSize: 14,
    color: "#ccc",
    fontFamily: getFont("regular"),
    lineHeight: 20,
  },
  crewBuyButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  crewBuyIcon: {
    marginRight: 8,
  },
  crewBuyButtonText: {
    fontSize: 16,
    fontWeight: "600",
    fontFamily: getFont("semiBold"),
  },
  noCrewsHint: {
    fontSize: 12,
    color: "#999",
    fontFamily: getFont("regular"),
    textAlign: "center",
    marginTop: 8,
    lineHeight: 16,
  },

  crewBuyModalSubtitle: {
    fontSize: 16,
    color: "#ccc",
    fontFamily: getFont("regular"),
    marginBottom: 20,
    lineHeight: 22,
  },
  loadingContainer: {
    alignItems: "center",
    padding: 40,
  },
  loadingText: {
    fontSize: 16,
    color: "#ccc",
    fontFamily: getFont("regular"),
    marginTop: 12,
  },
  noCrewsContainer: {
    alignItems: "center",
    padding: 40,
  },
  noCrewsText: {
    fontSize: 16,
    color: "#ccc",
    fontFamily: getFont("regular"),
    textAlign: "center",
    lineHeight: 22,
  },
  crewCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  ineligibleCrewCard: {
    opacity: 0.6,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  crewInfo: {
    flex: 1,
    marginRight: 16,
  },
  crewName: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 4,
  },
  crewMemberCount: {
    fontSize: 14,
    color: "#ccc",
    fontFamily: getFont("regular"),
  },
  ineligibleMessage: {
    fontSize: 12,
    color: "#ff6b6b",
    fontFamily: getFont("regular"),
    marginTop: 4,
  },
  ineligibleText: {
    color: "#999",
  },
  buyCrewTicketButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
    minWidth: 120,
  },
  disabledButton: {
    opacity: 0.6,
  },
  buyCrewTicketButtonText: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: getFont("semiBold"),
    marginBottom: 2,
  },
  crewDiscountText: {
    fontSize: 12,
    fontFamily: getFont("regular"),
    opacity: 0.9,
  },
  ineligibleButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    alignItems: "center",
    minWidth: 120,
  },
  ineligibleButtonText: {
    fontSize: 14,
    color: "#999",
    fontFamily: getFont("regular"),
  },

  // Spacer styles
  sectionSpacer: {
    height: 24,
    marginVertical: 8,
  },
});

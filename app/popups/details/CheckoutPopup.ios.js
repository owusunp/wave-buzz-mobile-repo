import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Dimensions,
  Animated,
  PanResponder,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { getFont } from "../../components/FontProvider";
import { useAlert } from "../../components/alerts";
import { useCart } from "../../../utilities/cartContext";
import apiService from "../../../utilities/apiService";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

export default function CheckoutPopup({ visible, onClose, navigation }) {
  const { showError, showAlert, showConfirmation } = useAlert();
  const {
    cart,
    removeFromCart,
    updateCartItemQuantity,
    clearCart,
    getCartItemCount,
    getCartTotal,
  } = useCart();
  const insets = useSafeAreaInsets();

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
          screen: "CheckoutPopup",
          cart_items_count: cart?.length || 0,
          cart_total: getCartTotal(),
          ...attributes,
        },
      };
      await apiService.social.tracing.sendTraceBatch([trace]);
    } catch (error) {
      console.warn("Failed to send trace:", error);
    }
  };

  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [showCheckoutCompletionPopup, setShowCheckoutCompletionPopup] =
    useState(false);
  const [showRemoveConfirmation, setShowRemoveConfirmation] = useState(false);
  const [ticketToRemove, setTicketToRemove] = useState(null);

  // New states for event selection
  const [showEventSelection, setShowEventSelection] = useState(false);
  const [selectedEventForCheckout, setSelectedEventForCheckout] =
    useState(null);

  // Simple animation for slide up
  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;

  // Simple pan responder for swipe to dismiss
  const panResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (evt, gestureState) => {
      // Only respond to downward swipes and significant movement
      return gestureState.dy > 10 && Math.abs(gestureState.dx) < 100;
    },
    onPanResponderMove: (evt, gestureState) => {
      const { dy } = gestureState;
      // Only allow downward movement for dismissing
      if (dy > 0) {
        slideAnim.setValue(dy);
      }
    },
    onPanResponderRelease: (evt, gestureState) => {
      const { dy, vy } = gestureState;

      // If swiped down significantly or with high velocity, close the modal
      if (dy > 150 || vy > 1.5) {
        // Animate to closed position
        Animated.timing(slideAnim, {
          toValue: SCREEN_HEIGHT,
          duration: 300,
          useNativeDriver: true,
        }).start(() => {
          onClose();
        });
      } else {
        // Snap back to open position
        Animated.spring(slideAnim, {
          toValue: 0,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }).start();
      }
    },
  });

  // Reset animation when modal opens/closes
  useEffect(() => {
    if (visible) {
      // Fetch user profile for tracing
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
        "CheckoutPopup Open",
        "EventDetails",
        "CheckoutPopup",
        {
          popup_type: "checkout",
          cart_items_count: cart?.length || 0,
          grouped_events_count: Object.keys(groupedCart).length,
          cart_total: getCartTotal(),
        },
        profileData,
      );

      // Reset checkout loading state
      setCheckoutLoading(false);
      setShowCheckoutCompletionPopup(false);

      // Animate slide up
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      // Reset animation value for next open
      slideAnim.setValue(SCREEN_HEIGHT);
    }
  }, [visible]);

  // Auto-remove tickets when user returns from browser
  useEffect(() => {
    // Auto-remove tickets when completion popup is shown (user returned from browser)
    if (showCheckoutCompletionPopup && selectedEventForCheckout) {
      removeEventTickets(selectedEventForCheckout);
    }
  }, [showCheckoutCompletionPopup, selectedEventForCheckout]);

  // Group cart items by event for better organization
  const groupedCart = useMemo(() => {
    const grouped = {};
    cart.forEach((item) => {
      if (!grouped[item.eventId]) {
        grouped[item.eventId] = {
          eventId: item.eventId,
          eventTitle: item.eventTitle,
          eventDate: item.eventDate,
          items: [],
        };
      }
      grouped[item.eventId].items.push(item);
    });
    return grouped;
  }, [cart]);

  const handleClose = () => {
    // Animate slide down
    Animated.timing(slideAnim, {
      toValue: SCREEN_HEIGHT,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      onClose();
    });
  };

  const handleRemoveItem = (ticketId) => {
    setTicketToRemove(ticketId);
    setShowRemoveConfirmation(true);
  };

  const confirmRemoveItem = () => {
    if (ticketToRemove) {
      removeFromCart(ticketToRemove);
    }
    setShowRemoveConfirmation(false);
    setTicketToRemove(null);
  };

  const cancelRemoveItem = () => {
    setShowRemoveConfirmation(false);
    setTicketToRemove(null);
  };

  const handleQuantityChange = (ticketId, newQuantity) => {
    if (newQuantity <= 0) {
      handleRemoveItem(ticketId);
    } else {
      updateCartItemQuantity(ticketId, newQuantity);
    }
  };

  // Helper function to remove all tickets for a specific event
  const removeEventTickets = (eventId) => {
    const eventTickets = cart.filter((item) => item.eventId === eventId);
    eventTickets.forEach((ticket) => {
      removeFromCart(ticket.ticketId);
    });
  };

  // Helper function to process checkout for a single event
  const processEventCheckout = async (eventId) => {
    const eventGroup = groupedCart[eventId];

    if (!eventGroup) {
      console.error("❌ No event group found for eventId:", eventId);
      return null;
    }

    const cartData = {};

    // Add ticket items to cart
    eventGroup.items.forEach((item) => {
      cartData[`ticket_${item.ticketId}`] = {
        name: item.ticketName,
        price: item.price,
        quantity: item.quantity,
        eventId: item.eventId,
      };
    });

    console.log("🚀 Processing checkout for event:", eventId);
    return await apiService.explore.processCheckout(eventId, cartData);
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      showAlert({
        title: "Empty Cart",
        message: "Please add some items to your cart first.",
        type: "info",
        buttons: [{ text: "OK" }],
      });

      // Send empty cart trace
      sendTrace(
        "interaction",
        "Checkout Empty Cart",
        "CheckoutPopup",
        "CheckoutPopup",
        {
          interaction_type: "checkout_attempt",
          failure_reason: "empty_cart",
        },
        profileData,
      );
      return;
    }

    // Send checkout start trace
    sendTrace(
      "interaction",
      "Checkout Start",
      "CheckoutPopup",
      "Browser",
      {
        interaction_type: "checkout_start",
        cart_items_count: cart.length,
        cart_total: getCartTotal(),
        events_count: Object.keys(groupedCart).length,
      },
      profileData,
    );

    const eventIds = Object.keys(groupedCart);

    // If multiple events, show selection modal
    if (eventIds.length > 1) {
      setShowEventSelection(true);
      return;
    }

    // If single event, proceed with checkout
    const eventId = eventIds[0];
    await processSingleEventCheckout(eventId);
  };

  const processSingleEventCheckout = async (eventId) => {
    setCheckoutLoading(true);

    try {
      const checkoutResult = await processEventCheckout(eventId);

      if (!checkoutResult || !checkoutResult.checkout_url) {
        showError(
          "Checkout Error",
          "Could not process checkout. Please try again.",
        );
        return;
      }

      console.log("🔗 Opening checkout URL:", checkoutResult.checkout_url);
      await WebBrowser.openBrowserAsync(checkoutResult.checkout_url);

      // Set selected event for completion popup
      setSelectedEventForCheckout(eventId);
      setShowCheckoutCompletionPopup(true);
    } catch (error) {
      console.error("❌ Checkout error:", error);
      const errorMessage =
        error.response?.data?.error ||
        error.message ||
        "An error occurred during checkout. Please try again.";
      showError("Checkout Error", errorMessage);
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleEventSelection = (eventId) => {
    setShowEventSelection(false);
    setSelectedEventForCheckout(eventId);
    processSingleEventCheckout(eventId);
  };

  const handleCancelEventSelection = () => {
    setShowEventSelection(false);
    setSelectedEventForCheckout(null);
  };

  const handleCloseCheckoutCompletionPopup = () => {
    setShowCheckoutCompletionPopup(false);
    setSelectedEventForCheckout(null);

    // Close the cart popup if cart is now empty
    if (cart.length === 0) {
      onClose();
    }

    // Navigate to explore page (home tab)
    if (navigation && navigation.switchToTab) {
      navigation.switchToTab("home");
    }
  };

  const handleViewMyTickets = () => {
    setShowCheckoutCompletionPopup(false);
    setSelectedEventForCheckout(null);

    // Close the cart popup if cart is now empty
    if (cart.length === 0) {
      onClose();
    }

    // Navigate to Tickets if navigation is provided
    if (navigation) {
      navigation.navigate("Tickets");
    }
  };

  const renderCartItem = (item) => (
    <View key={item.ticketId} style={styles.cartItem}>
      <View style={styles.itemInfo}>
        <Text style={styles.itemName}>{item.ticketName}</Text>
        <Text style={styles.itemPrice}>${item.price.toFixed(2)}</Text>
        {item.description && (
          <Text style={styles.itemDescription} numberOfLines={2}>
            {item.description}
          </Text>
        )}
      </View>
      <View style={styles.itemControls}>
        <View style={styles.quantityControls}>
          <TouchableOpacity
            style={styles.quantityButton}
            onPress={() =>
              handleQuantityChange(item.ticketId, item.quantity - 1)
            }
          >
            <Ionicons name="remove" size={16} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.quantityText}>{item.quantity}</Text>
          <TouchableOpacity
            style={styles.quantityButton}
            onPress={() =>
              handleQuantityChange(item.ticketId, item.quantity + 1)
            }
          >
            <Ionicons name="add" size={16} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const renderEventGroup = (group) => (
    <View key={group.eventId} style={styles.eventGroup}>
      <View style={styles.eventHeader}>
        <Text style={styles.eventTitle} numberOfLines={1}>
          {group.eventTitle}
        </Text>
        {group.eventDate && (
          <Text style={styles.eventDate}>
            {new Date(group.eventDate).toLocaleDateString()}
          </Text>
        )}
      </View>
      {group.items.map(renderCartItem)}
    </View>
  );

  const renderEmptyCart = () => (
    <View style={styles.emptyCart}>
      <Ionicons name="cart-outline" size={60} color="#666" />
      <Text style={styles.emptyCartTitle}>Your cart is empty</Text>
      <Text style={styles.emptyCartText}>
        Add some tickets to your cart to get started
      </Text>
    </View>
  );

  const renderRemoveConfirmation = () => {
    if (!showRemoveConfirmation) return null;

    return (
      <View style={styles.confirmationOverlay}>
        <View style={styles.confirmationContainer}>
          <View style={styles.confirmationContent}>
            <Ionicons
              name="warning"
              size={24}
              color="#008d95"
              style={styles.confirmationIcon}
            />
            <Text style={styles.confirmationTitle}>Remove Item</Text>
            <Text style={styles.confirmationMessage}>
              Are you sure you want to remove this item from your cart?
            </Text>
          </View>
          <View style={styles.confirmationButtons}>
            <TouchableOpacity
              style={styles.confirmationButtonCancel}
              onPress={cancelRemoveItem}
            >
              <Text style={styles.confirmationButtonCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.confirmationButtonConfirm}
              onPress={confirmRemoveItem}
            >
              <Text style={styles.confirmationButtonConfirmText}>Remove</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  if (!visible) return null;

  return (
    <>
      <Modal
        visible={visible}
        animationType="none"
        transparent={true}
        onRequestClose={handleClose}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={handleClose}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => {}}
            style={styles.modalWrapper}
          >
            <Animated.View
              style={[
                styles.modalContainer,
                {
                  transform: [{ translateY: slideAnim }],
                  paddingBottom: insets.bottom,
                },
              ]}
            >
              {/* Header with drag handle */}
              <View style={styles.header} {...panResponder.panHandlers}>
                <View style={styles.dragHandle} />
                <View style={styles.headerContent}>
                  <Text style={styles.title}>Cart</Text>
                </View>
                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={handleClose}
                >
                  <Ionicons name="close" size={24} color="#fff" />
                </TouchableOpacity>
              </View>

              {/* Content */}
              <View style={styles.content}>
                {cart.length === 0 ? (
                  renderEmptyCart()
                ) : (
                  <>
                    <ScrollView
                      style={styles.cartScrollView}
                      showsVerticalScrollIndicator={false}
                      contentContainerStyle={styles.cartScrollContent}
                    >
                      {Object.values(groupedCart).map(renderEventGroup)}
                    </ScrollView>

                    {/* Footer */}
                    <View style={styles.footer}>
                      <View style={styles.totalContainer}>
                        <Text style={styles.totalLabel}>Total</Text>
                        <Text style={styles.totalAmount}>
                          ${getCartTotal().toFixed(2)}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={[
                          styles.checkoutButton,
                          checkoutLoading && styles.checkoutButtonDisabled,
                        ]}
                        onPress={handleCheckout}
                        disabled={checkoutLoading}
                      >
                        {checkoutLoading ? (
                          <ActivityIndicator color="#fff" />
                        ) : (
                          <Text style={styles.checkoutButtonText}>
                            Checkout
                          </Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </View>
            </Animated.View>
          </TouchableOpacity>
        </TouchableOpacity>

        {/* Render confirmation overlay within the main modal */}
        {renderRemoveConfirmation()}

        {/* Event Selection Overlay - within main modal */}
        {showEventSelection && (
          <View style={styles.eventSelectionOverlay}>
            <View style={styles.eventSelectionContainer}>
              <View style={styles.eventSelectionHeader}>
                <Text style={styles.eventSelectionTitle}>Choose Event</Text>
                <Text style={styles.eventSelectionSubtitle}>
                  Select which event you'd like to checkout
                </Text>
              </View>

              <View style={styles.eventSelectionContent}>
                {Object.values(groupedCart).map((group, index) => {
                  const totalPrice = group.items.reduce(
                    (sum, item) => sum + item.price * item.quantity,
                    0,
                  );
                  const totalQuantity = group.items.reduce(
                    (sum, item) => sum + item.quantity,
                    0,
                  );
                  return (
                    <TouchableOpacity
                      key={group.eventId}
                      style={[
                        styles.eventSelectionItem,
                        index === Object.values(groupedCart).length - 1 &&
                          styles.eventSelectionItemLast,
                      ]}
                      onPress={() => handleEventSelection(group.eventId)}
                      activeOpacity={0.8}
                    >
                      <View style={styles.eventSelectionItemLeft}>
                        <View style={styles.eventSelectionItemIcon}>
                          <Ionicons name="calendar" size={24} color="#008d95" />
                        </View>
                        <View style={styles.eventSelectionItemInfo}>
                          <Text
                            style={styles.eventSelectionItemTitle}
                            numberOfLines={2}
                          >
                            {group.eventTitle}
                          </Text>
                          {group.eventDate && (
                            <Text style={styles.eventSelectionItemDate}>
                              {new Date(group.eventDate).toLocaleDateString(
                                "en-US",
                                {
                                  weekday: "short",
                                  month: "short",
                                  day: "numeric",
                                },
                              )}
                            </Text>
                          )}
                          <Text style={styles.eventSelectionItemCount}>
                            {totalQuantity} ticket
                            {totalQuantity > 1 ? "s" : ""} • $
                            {totalPrice.toFixed(2)}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.eventSelectionItemRight}>
                        <Ionicons
                          name="chevron-forward"
                          size={20}
                          color="#666"
                        />
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={styles.eventSelectionCancelButton}
                onPress={handleCancelEventSelection}
                activeOpacity={0.8}
              >
                <Text style={styles.eventSelectionCancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Checkout Completion Overlay - within main modal */}
        {showCheckoutCompletionPopup && (
          <View style={styles.completionModalOverlay}>
            <View style={styles.completionModalContainer}>
              <View style={styles.completionModalContent}>
                <View style={styles.completionModalIcon}>
                  <Ionicons name="globe-outline" size={48} color="#008d95" />
                </View>
                <Text style={styles.completionModalTitle}>
                  Complete Checkout in Browser
                </Text>
                <Text style={styles.completionModalText}>
                  Your browser has been opened to complete the checkout process.
                  When you're done, you can view your tickets in the app!
                </Text>
                <View style={styles.completionModalButtons}>
                  <TouchableOpacity
                    style={[
                      styles.completionModalButton,
                      styles.secondaryButton,
                    ]}
                    onPress={handleCloseCheckoutCompletionPopup}
                  >
                    <Text
                      style={[
                        styles.completionModalButtonText,
                        styles.secondaryButtonText,
                      ]}
                    >
                      Continue Exploring
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.completionModalButton, styles.primaryButton]}
                    onPress={handleViewMyTickets}
                  >
                    <Ionicons
                      name="ticket-outline"
                      size={18}
                      color="#fff"
                      style={styles.buttonIcon}
                    />
                    <Text style={styles.completionModalButtonText}>
                      My Tickets
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
    zIndex: 1,
  },
  modalWrapper: {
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
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    position: "relative",
    alignItems: "center",
  },
  dragHandle: {
    width: 40,
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    borderRadius: 2,
    marginBottom: 20,
  },
  headerContent: {
    alignItems: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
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
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  cartScrollView: {
    flex: 1,
  },
  cartScrollContent: {
    paddingVertical: 20,
  },
  eventGroup: {
    marginBottom: 20,
  },
  eventHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  eventTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    maxWidth: "80%",
  },
  eventDate: {
    fontSize: 14,
    color: "#999",
    fontFamily: getFont("regular"),
  },
  cartItem: {
    flexDirection: "row",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: "center",
  },
  itemInfo: {
    flex: 1,
    marginRight: 12,
  },
  itemName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#fff",
    fontFamily: getFont("semibold"),
    marginBottom: 4,
  },
  itemPrice: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#008d95",
    fontFamily: getFont("bold"),
    marginBottom: 4,
  },
  itemDescription: {
    fontSize: 14,
    color: "#999",
    fontFamily: getFont("regular"),
  },
  itemControls: {
    alignItems: "center",
    justifyContent: "center",
  },
  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    padding: 4,
  },
  quantityButton: {
    backgroundColor: "#008d95",
    borderRadius: 12,
    width: 28,
    height: 28,
    justifyContent: "center",
    alignItems: "center",
  },
  quantityText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#fff",
    fontFamily: getFont("semibold"),
    paddingHorizontal: 16,
    textAlign: "center",
  },
  emptyCart: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  emptyCartTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  emptyCartText: {
    fontSize: 16,
    color: "#999",
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
  footer: {
    paddingTop: 20,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.1)",
  },
  totalContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#008d95",
    fontFamily: getFont("bold"),
  },
  checkoutButton: {
    backgroundColor: "#008d95",
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  checkoutButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    fontFamily: getFont("semibold"),
  },
  checkoutButtonDisabled: {
    opacity: 0.6,
  },
  // Checkout completion modal styles
  completionModalOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.85)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 2000,
  },
  completionModalContainer: {
    backgroundColor: "rgba(30, 30, 30, 0.95)",
    borderRadius: 20,
    padding: 24,
    marginHorizontal: 20,
    maxWidth: 400,
    width: "90%",
  },
  completionModalContent: {
    alignItems: "center",
  },
  completionModalIcon: {
    marginBottom: 20,
  },
  completionModalTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 12,
    textAlign: "center",
  },
  completionModalText: {
    fontSize: 16,
    color: "#ccc",
    fontFamily: getFont("regular"),
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 22,
  },
  completionModalButtons: {
    width: "100%",
    gap: 12,
  },
  completionModalButton: {
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  primaryButton: {
    backgroundColor: "#008d95",
  },
  secondaryButton: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  completionModalButtonText: {
    fontSize: 16,
    fontWeight: "600",
    fontFamily: getFont("semibold"),
    color: "#fff",
  },
  secondaryButtonText: {
    color: "#ccc",
  },
  buttonIcon: {
    marginRight: 8,
  },
  // Confirmation overlay styles
  confirmationOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },
  confirmationContainer: {
    backgroundColor: "rgba(30, 30, 30, 0.95)",
    borderRadius: 20,
    padding: 24,
    marginHorizontal: 20,
    maxWidth: 320,
    width: "100%",
  },
  confirmationContent: {
    alignItems: "center",
    marginBottom: 24,
  },
  confirmationIcon: {
    marginBottom: 16,
  },
  confirmationTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    textAlign: "center",
    marginBottom: 8,
  },
  confirmationMessage: {
    fontSize: 14,
    color: "#ccc",
    fontFamily: getFont("regular"),
    textAlign: "center",
    lineHeight: 20,
  },
  confirmationButtons: {
    flexDirection: "row",
    gap: 12,
  },
  confirmationButtonCancel: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  confirmationButtonCancelText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    fontFamily: getFont("semibold"),
  },
  confirmationButtonConfirm: {
    flex: 1,
    backgroundColor: "#008d95",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  confirmationButtonConfirmText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    fontFamily: getFont("semibold"),
  },
  // Event selection modal styles
  eventSelectionOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.85)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
    zIndex: 1000,
  },
  eventSelectionContainer: {
    backgroundColor: "#1a1a1a",
    borderRadius: 24,
    paddingTop: 32,
    paddingBottom: 24,
    paddingHorizontal: 24,
    width: "100%",
    maxWidth: 400,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.25,
    shadowRadius: 25,
    elevation: 10,
  },
  eventSelectionHeader: {
    alignItems: "center",
    marginBottom: 24,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
  },
  eventSelectionTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 8,
  },
  eventSelectionSubtitle: {
    fontSize: 16,
    color: "#a0a0a0",
    fontFamily: getFont("regular"),
    textAlign: "center",
    lineHeight: 22,
  },
  eventSelectionContent: {
    marginBottom: 20,
  },
  eventSelectionItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  eventSelectionItemLast: {
    marginBottom: 0,
  },
  eventSelectionItemLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  eventSelectionItemIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "rgba(0, 141, 149, 0.15)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  eventSelectionItemInfo: {
    flex: 1,
  },
  eventSelectionItemTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: "#fff",
    fontFamily: getFont("semibold"),
    marginBottom: 4,
    lineHeight: 22,
  },
  eventSelectionItemDate: {
    fontSize: 14,
    color: "#a0a0a0",
    fontFamily: getFont("regular"),
    marginBottom: 4,
  },
  eventSelectionItemCount: {
    fontSize: 14,
    color: "#008d95",
    fontFamily: getFont("medium"),
    fontWeight: "500",
  },
  eventSelectionItemRight: {
    marginLeft: 12,
  },
  eventSelectionCancelButton: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignSelf: "center",
    marginTop: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  eventSelectionCancelText: {
    color: "#a0a0a0",
    fontSize: 16,
    fontWeight: "600",
    fontFamily: getFont("semibold"),
  },
});

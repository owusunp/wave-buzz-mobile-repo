import React, { useState, useCallback, useMemo, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  TextInput,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { getFont } from "../components/FontProvider";
import { useAlert } from "../components/alerts";
import { useCart } from "../../utilities/cartContext";
import apiService from "../../utilities/apiService";
import TransparentSafeAreaView from "../components/screen/TransparentSafeAreaView";

export default function CartScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { showError } = useAlert();
  const {
    cart,
    removeFromCart,
    updateCartItemQuantity,
    clearCart,
    getCartItemCount,
    getCartTotal,
  } = useCart();

  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [showCheckoutCompletionPopup, setShowCheckoutCompletionPopup] =
    useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponCode, setCouponCode] = useState("");
  const [couponError, setCouponError] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [profileData, setProfileData] = useState(null);

  // OTEL Tracing utility function
  const sendTrace = async (
    type,
    name,
    fromPage,
    toPage,
    attributes = {},
    userProfile = null,
  ) => {
    try {
      const trace = {
        type,
        name,
        timestamp: new Date().toISOString(),
        from_page: fromPage,
        to_page: toPage,
        latency_ms: Date.now() % 1000,
        user_id: userProfile?.username || null,
        attributes: {
          platform: Platform.OS,
          screen: "CartScreen",
          ...attributes,
        },
      };
      await apiService.social.tracing.sendTraceBatch([trace]);
    } catch (error) {
      console.warn("Failed to send trace:", error);
    }
  };

  // Fetch user profile and send component mount trace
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
      "CartScreen Mount",
      "previous_screen",
      "CartScreen",
      {
        cart_items_count: cart.length,
        cart_total: getCartTotal(),
      },
      profileData,
    );
  }, []);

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

  // Calculate totals with coupon discount
  const getDiscountAmount = useCallback(() => {
    if (!appliedCoupon) return 0;
    const subtotal = getCartTotal();
    return subtotal * (appliedCoupon.discount_percentage / 100);
  }, [appliedCoupon, getCartTotal]);

  const getDiscountedTotal = useCallback(() => {
    return getCartTotal() - getDiscountAmount();
  }, [getCartTotal, getDiscountAmount]);

  const handleQuantityChange = (ticketId, newQuantity) => {
    sendTrace(
      "interaction",
      "Cart Quantity Change",
      "CartScreen",
      "CartScreen",
      {
        ticket_id: ticketId,
        new_quantity: newQuantity,
        action: newQuantity <= 0 ? "remove" : "update",
      },
      profileData,
    );

    if (newQuantity <= 0) {
      Alert.alert(
        "Remove Item",
        "Are you sure you want to remove this item from your cart?",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Remove",
            style: "destructive",
            onPress: () => removeFromCart(ticketId),
          },
        ],
      );
    } else {
      updateCartItemQuantity(ticketId, newQuantity);
    }
  };

  const handleRemoveItem = (ticketId) => {
    sendTrace(
      "interaction",
      "Cart Item Remove Button",
      "CartScreen",
      "CartScreen",
      {
        ticket_id: ticketId,
      },
      profileData,
    );

    Alert.alert(
      "Remove Item",
      "Are you sure you want to remove this item from your cart?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => removeFromCart(ticketId),
        },
      ],
    );
  };

  const handleClearCart = () => {
    Alert.alert(
      "Clear Cart",
      "Are you sure you want to remove all items from your cart?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: () => {
            clearCart();
            setAppliedCoupon(null);
            setCouponCode("");
          },
        },
      ],
    );
  };

  const handleCouponSubmit = async () => {
    setCouponError("");
    setCouponLoading(true);

    try {
      if (!couponCode.trim()) {
        setCouponError("Please enter a coupon code");
        return;
      }

      // For demo purposes, we'll simulate coupon validation
      // In a real app, you'd call an API to validate the coupon
      const mockCoupon = {
        code: couponCode.trim(),
        discount_percentage: 10, // 10% discount
        valid: true,
      };

      if (mockCoupon.valid) {
        setAppliedCoupon(mockCoupon);
        setCouponCode("");
        setCouponError("");
        console.log("✅ Coupon applied successfully:", mockCoupon);
      } else {
        setCouponError("Invalid coupon code. Please try again.");
      }
    } catch (error) {
      console.error("❌ Error applying coupon:", error);
      setCouponError("An error occurred while applying the coupon.");
    } finally {
      setCouponLoading(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode("");
    setCouponError("");
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      Alert.alert("Empty Cart", "Please add some items to your cart first.");
      return;
    }

    setCheckoutLoading(true);

    try {
      // Group items by event for checkout
      const checkoutPromises = Object.values(groupedCart).map(async (group) => {
        const cartData = {};

        // Add ticket items to cart
        group.items.forEach((item) => {
          cartData[`ticket_${item.ticketId}`] = {
            name: item.ticketName,
            price: item.price,
            quantity: item.quantity,
            eventId: item.eventId,
          };
        });

        // Add coupon if applied
        if (appliedCoupon) {
          cartData.coupon_code = appliedCoupon.code;
          cartData.discount_percentage = appliedCoupon.discount_percentage;
        }

        console.log("🚀 Processing checkout for event:", group.eventId);
        return apiService.explore.processCheckout(group.eventId, cartData);
      });

      const checkoutResults = await Promise.all(checkoutPromises);

      // Check if all checkouts succeeded
      const failedCheckouts = checkoutResults.filter(
        (result) => !result.checkout_url,
      );

      if (failedCheckouts.length > 0) {
        Alert.alert(
          "Checkout Error",
          "Some items could not be processed. Please try again.",
        );
        return;
      }

      // Open the first checkout URL (in a real app, you might want to handle multiple events differently)
      const firstCheckoutUrl = checkoutResults[0].checkout_url;

      if (firstCheckoutUrl) {
        console.log("🔗 Opening checkout URL:", firstCheckoutUrl);
        await WebBrowser.openBrowserAsync(firstCheckoutUrl);
        setShowCheckoutCompletionPopup(true);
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

  const handleCloseCheckoutCompletionPopup = () => {
    setShowCheckoutCompletionPopup(false);
    // Clear cart after successful checkout
    clearCart();
    setAppliedCoupon(null);
    // Navigate back to home
    navigation.switchToTab("home");
  };

  const handleViewMyTickets = () => {
    setShowCheckoutCompletionPopup(false);
    clearCart();
    setAppliedCoupon(null);
    navigation.navigate("Tickets");
  };

  const renderCartItem = (item) => (
    <View key={item.ticketId} style={styles.cartItem}>
      <View style={styles.itemInfo}>
        <Text style={styles.itemName}>{item.ticketName}</Text>
        <Text style={styles.itemPrice}>${item.price.toFixed(2)}</Text>
        {item.description && (
          <Text style={styles.itemDescription}>{item.description}</Text>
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
            <Ionicons name="remove" size={20} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.quantityText}>{item.quantity}</Text>
          <TouchableOpacity
            style={styles.quantityButton}
            onPress={() =>
              handleQuantityChange(item.ticketId, item.quantity + 1)
            }
          >
            <Ionicons name="add" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={styles.removeButton}
          onPress={() => handleRemoveItem(item.ticketId)}
        >
          <Ionicons name="trash-outline" size={20} color="#FF3B30" />
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderEventGroup = (group) => (
    <View key={group.eventId} style={styles.eventGroup}>
      <Text style={styles.eventTitle}>{group.eventTitle}</Text>
      {group.eventDate && (
        <Text style={styles.eventDate}>
          {new Date(group.eventDate).toLocaleDateString()}
        </Text>
      )}
      {group.items.map(renderCartItem)}
    </View>
  );

  const renderCouponSection = () => (
    <View style={styles.couponSection}>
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
              couponLoading && styles.buttonDisabled,
            ]}
            onPress={handleCouponSubmit}
            disabled={couponLoading}
          >
            {couponLoading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.couponButtonText}>Apply</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.appliedCouponContainer}>
          <View style={styles.appliedCouponInfo}>
            <Ionicons name="checkmark-circle" size={20} color="#34C759" />
            <Text style={styles.appliedCouponText}>
              {appliedCoupon.code} ({appliedCoupon.discount_percentage}% off)
            </Text>
          </View>
          <TouchableOpacity
            style={styles.removeCouponButton}
            onPress={removeCoupon}
          >
            <Text style={styles.removeCouponText}>Remove</Text>
          </TouchableOpacity>
        </View>
      )}
      {couponError && <Text style={styles.couponError}>{couponError}</Text>}
    </View>
  );

  const renderOrderSummary = () => {
    const subtotal = getCartTotal();
    const discount = getDiscountAmount();
    const total = getDiscountedTotal();

    return (
      <View style={styles.orderSummary}>
        <Text style={styles.sectionTitle}>Order Summary</Text>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Subtotal</Text>
          <Text style={styles.summaryValue}>${subtotal.toFixed(2)}</Text>
        </View>
        {discount > 0 && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Discount</Text>
            <Text style={[styles.summaryValue, styles.discountValue]}>
              -${discount.toFixed(2)}
            </Text>
          </View>
        )}
        <View style={[styles.summaryRow, styles.totalRow]}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>${total.toFixed(2)}</Text>
        </View>
      </View>
    );
  };

  if (cart.length === 0) {
    return (
      <TransparentSafeAreaView
        style={[styles.container, { paddingTop: insets.top }]}
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Cart</Text>
          <View style={styles.headerRight} />
        </View>
        <View style={styles.emptyCart}>
          <Ionicons name="cart-outline" size={80} color="#666" />
          <Text style={styles.emptyCartTitle}>Your cart is empty</Text>
          <Text style={styles.emptyCartText}>
            Add some tickets to your cart to get started
          </Text>
          <TouchableOpacity
            style={styles.exploreButton}
            onPress={() => navigation.switchToTab("home")}
          >
            <Text style={styles.exploreButtonText}>Explore Events</Text>
          </TouchableOpacity>
        </View>
      </TransparentSafeAreaView>
    );
  }

  return (
    <TransparentSafeAreaView
      style={[styles.container, { paddingTop: insets.top }]}
    >
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Cart ({getCartItemCount()})</Text>
        <TouchableOpacity style={styles.clearButton} onPress={handleClearCart}>
          <Ionicons name="trash-outline" size={20} color="#FF3B30" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {Object.values(groupedCart).map(renderEventGroup)}
        {renderCouponSection()}
        {renderOrderSummary()}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.checkoutButton,
            checkoutLoading && styles.buttonDisabled,
          ]}
          onPress={handleCheckout}
          disabled={checkoutLoading}
        >
          {checkoutLoading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.checkoutButtonText}>
              Checkout - ${getDiscountedTotal().toFixed(2)}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Checkout Completion Modal */}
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
                When you're done, you can view your tickets in the app!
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
    </TransparentSafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
    paddingBottom: 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  headerRight: {
    width: 40,
  },
  clearButton: {
    padding: 8,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  eventGroup: {
    marginBottom: 30,
  },
  eventTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 4,
  },
  eventDate: {
    fontSize: 14,
    color: "#999",
    fontFamily: getFont("regular"),
    marginBottom: 15,
  },
  cartItem: {
    flexDirection: "row",
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderRadius: 12,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 4,
  },
  itemPrice: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#007AFF",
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
    gap: 10,
  },
  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 20,
    padding: 5,
  },
  quantityButton: {
    backgroundColor: "#007AFF",
    borderRadius: 15,
    width: 30,
    height: 30,
    justifyContent: "center",
    alignItems: "center",
  },
  quantityText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    paddingHorizontal: 15,
  },
  removeButton: {
    padding: 5,
  },
  couponSection: {
    marginTop: 20,
    marginBottom: 20,
    padding: 20,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 15,
  },
  couponInputContainer: {
    flexDirection: "row",
    gap: 10,
  },
  couponInput: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 8,
    padding: 12,
    color: "#fff",
    fontFamily: getFont("regular"),
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  couponButton: {
    backgroundColor: "#007AFF",
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    justifyContent: "center",
  },
  couponButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  appliedCouponContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(52, 199, 89, 0.1)",
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(52, 199, 89, 0.3)",
  },
  appliedCouponInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  appliedCouponText: {
    color: "#34C759",
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  removeCouponButton: {
    backgroundColor: "rgba(255, 59, 48, 0.1)",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(255, 59, 48, 0.3)",
  },
  removeCouponText: {
    color: "#FF3B30",
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  couponError: {
    color: "#FF3B30",
    marginTop: 10,
    fontFamily: getFont("regular"),
  },
  orderSummary: {
    marginBottom: 20,
    padding: 20,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  summaryLabel: {
    fontSize: 16,
    color: "#999",
    fontFamily: getFont("regular"),
  },
  summaryValue: {
    fontSize: 16,
    color: "#fff",
    fontFamily: getFont("regular"),
  },
  discountValue: {
    color: "#34C759",
  },
  totalRow: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.1)",
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  totalValue: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#008d95",
    fontFamily: getFont("bold"),
  },
  footer: {
    padding: 20,
    paddingBottom: 30,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.1)",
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
    fontSize: 18,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  emptyCart: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
    paddingBottom: 0, // Ensure no extra bottom padding
  },
  emptyCartTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginTop: 20,
    marginBottom: 10,
  },
  emptyCartText: {
    fontSize: 16,
    color: "#999",
    fontFamily: getFont("regular"),
    textAlign: "center",
    marginBottom: 30,
  },
  exploreButton: {
    backgroundColor: "#008d95",
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 32,
  },
  exploreButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  // Modal styles
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    justifyContent: "center",
    alignItems: "center",
    // Removed padding for true edge-to-edge
  },
  modalContainer: {
    backgroundColor: "rgba(28, 28, 30, 0.95)",
    borderRadius: 20,
    padding: 24,
    width: "90%",
    maxWidth: 320,
    alignItems: "center",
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
});

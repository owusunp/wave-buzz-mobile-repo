import React, { useState, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { getFont } from "./FontProvider";
import { useAlert } from "./alerts";
import { useCart } from "../../utilities/cartContext";
import apiService from "../../utilities/apiService";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

export default function CartPopup({ visible, onClose, navigation }) {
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

  const handleRemoveItem = (ticketId) => {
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

  const handleQuantityChange = (ticketId, newQuantity) => {
    if (newQuantity <= 0) {
      handleRemoveItem(ticketId);
    } else {
      updateCartItemQuantity(ticketId, newQuantity);
    }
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
    // Close the cart popup
    onClose();
  };

  const handleViewMyTickets = () => {
    setShowCheckoutCompletionPopup(false);
    clearCart();
    onClose();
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

  if (!visible) return null;

  return (
    <>
      <Modal
        visible={visible}
        transparent={true}
        animationType="fade"
        onRequestClose={onClose}
      >
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={onClose}
        >
          <View style={styles.popupContainer}>
            <TouchableOpacity activeOpacity={1} onPress={() => {}}>
              {/* Header */}
              <View style={styles.header}>
                <Text style={styles.headerTitle}>Cart</Text>
                <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                  <Ionicons name="close" size={24} color="#fff" />
                </TouchableOpacity>
              </View>

              {/* Content */}
              {cart.length === 0 ? (
                renderEmptyCart()
              ) : (
                <>
                  <ScrollView
                    style={styles.content}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.scrollContent}
                  >
                    {Object.values(groupedCart).map(renderEventGroup)}
                  </ScrollView>

                  {/* Footer with total and checkout */}
                  <View style={styles.footer}>
                    <View style={styles.totalContainer}>
                      <Text style={styles.totalLabel}>Total</Text>
                      <Text style={styles.totalValue}>
                        ${getCartTotal().toFixed(2)}
                      </Text>
                    </View>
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
                        <Text style={styles.checkoutButtonText}>Checkout</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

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
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  popupContainer: {
    backgroundColor: "#1C1C1E",
    borderRadius: 24,
    width: SCREEN_WIDTH * 0.92,
    maxHeight: SCREEN_HEIGHT * 0.85,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 15,
    },
    shadowOpacity: 0.6,
    shadowRadius: 25,
    elevation: 15,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
  },
  closeButton: {
    padding: 8,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    maxHeight: SCREEN_HEIGHT * 0.5,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  eventGroup: {
    marginBottom: 24,
  },
  eventHeader: {
    marginBottom: 12,
  },
  eventTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 4,
  },
  eventDate: {
    fontSize: 14,
    color: "#999",
    fontFamily: getFont("regular"),
  },
  cartItem: {
    flexDirection: "row",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  itemInfo: {
    flex: 1,
    marginRight: 12,
  },
  itemName: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginBottom: 4,
  },
  itemPrice: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#008d95",
    fontFamily: getFont("bold"),
    marginBottom: 4,
  },
  itemDescription: {
    fontSize: 12,
    color: "#999",
    fontFamily: getFont("regular"),
  },
  itemControls: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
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
    width: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  quantityText: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    paddingHorizontal: 12,
    minWidth: 30,
    textAlign: "center",
  },

  emptyCart: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyCartTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    marginTop: 16,
    marginBottom: 8,
  },
  emptyCartText: {
    fontSize: 14,
    color: "#999",
    fontFamily: getFont("regular"),
    textAlign: "center",
  },
  footer: {
    paddingHorizontal: 24,
    paddingVertical: 24,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.08)",
    backgroundColor: "rgba(0, 0, 0, 0.2)",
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
  totalValue: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#008d95",
    fontFamily: getFont("bold"),
  },
  checkoutButton: {
    backgroundColor: "#008d95",
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#008d95",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  checkoutButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  // Checkout completion modal styles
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

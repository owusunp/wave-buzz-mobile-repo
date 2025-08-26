import React from "react";
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getFont } from "../../components/FontProvider";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

export default function GetTicketsModal({
  visible,
  onClose,
  theme,
  getContrastingColor,
  isPaidEvent,
  hasGlobalCartItems,
  getGlobalCartTotal,
  getDiscountAmount,
  getGlobalDiscountedTotal,
  getGlobalCartItemCount,
  getCartItemsByEvent,
  renderCrewBuySection,
  isCrewBuyEnabled,
  renderTicketOptionsForPopup,
  renderCouponSection,
  renderCartSummary,
  handleCheckout,
  checkoutLoading,
}) {
  if (!isPaidEvent()) return null;

  const hasItemsInCart = hasGlobalCartItems();
  const globalTotal = getGlobalDiscountedTotal();
  const globalItemCount = getGlobalCartItemCount();

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.ticketModalOverlay}>
        <TouchableOpacity
          style={styles.ticketModalBackdrop}
          activeOpacity={1}
          onPress={onClose}
        />
        <View style={styles.ticketModalContainer}>
          <View style={styles.ticketModalHeader}>
            <Text style={styles.ticketModalTitle}>Get Tickets</Text>
            <TouchableOpacity
              style={styles.ticketModalCloseButton}
              onPress={onClose}
            >
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.ticketModalContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Crew Buy Section */}
            {renderCrewBuySection()}

            {/* Spacer */}
            {isCrewBuyEnabled() && <View style={styles.sectionSpacer} />}

            {/* Ticket Options */}
            {renderTicketOptionsForPopup()}

            {/* Coupon Section */}
            {renderCouponSection()}

            {/* Cart Summary - Now shows global cart */}
            {hasItemsInCart && renderCartSummary()}
          </ScrollView>

          {/* Bottom Actions */}
          <View style={styles.ticketModalFooter}>
            {hasItemsInCart ? (
              <TouchableOpacity
                style={[
                  styles.ticketModalCheckoutButton,
                  { backgroundColor: theme.primary },
                ]}
                onPress={() => {
                  onClose();
                  handleCheckout();
                }}
                disabled={checkoutLoading}
              >
                {checkoutLoading ? (
                  <ActivityIndicator
                    size="small"
                    color={getContrastingColor(theme.primary)}
                  />
                ) : (
                  <>
                    <Text
                      style={[
                        styles.ticketModalCheckoutButtonText,
                        {
                          color: getContrastingColor(theme.primary),
                        },
                      ]}
                    >
                      Checkout - ${globalTotal.toFixed(2)}
                    </Text>
                    <Text
                      style={[
                        styles.ticketModalCheckoutButtonSubtext,
                        {
                          color: getContrastingColor(theme.primary),
                        },
                      ]}
                    >
                      {globalItemCount} item
                      {globalItemCount !== 1 ? "s" : ""} from{" "}
                      {Object.keys(getCartItemsByEvent()).length} event
                      {Object.keys(getCartItemsByEvent()).length !== 1
                        ? "s"
                        : ""}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            ) : (
              <View style={styles.ticketModalEmptyState}>
                <Text style={styles.ticketModalEmptyText}>
                  Add tickets to your cart to continue
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
  // Spacer styles
  sectionSpacer: {
    height: 24,
    marginVertical: 8,
  },
});

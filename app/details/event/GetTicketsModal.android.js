import React, { useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  BackHandler,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getFont } from "../../components/FontProvider";
import { useSafeAreaInsets, SafeAreaView } from "react-native-safe-area-context";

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
  const insets = useSafeAreaInsets();

  // Handle Android hardware back button
  useEffect(() => {
    if (!visible) return;

    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (visible) {
        onClose();
        return true; // Prevent default behavior
      }
      return false;
    });

    return () => backHandler.remove();
  }, [visible, onClose]);

  if (!isPaidEvent() || !visible) return null;

  const hasItemsInCart = hasGlobalCartItems();
  const globalTotal = getGlobalDiscountedTotal();
  const globalItemCount = getGlobalCartItemCount();

  return (
    <View style={[styles.container, StyleSheet.absoluteFillObject]}>
      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              console.log("Back button pressed - closing modal");
              onClose();
            }}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Get Tickets</Text>
          <View style={styles.headerRight} />
        </View>

        {/* Content */}
        <ScrollView
          style={styles.content}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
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

        {/* Bottom Actions - Fixed at bottom */}
        <View style={[styles.footer, { paddingBottom: insets.bottom }]}>
          {hasItemsInCart ? (
            <TouchableOpacity
              style={[
                styles.checkoutButton,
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
                      styles.checkoutButtonText,
                      {
                        color: getContrastingColor(theme.primary),
                      },
                    ]}
                  >
                    Checkout - ${globalTotal.toFixed(2)}
                  </Text>
                  <Text
                    style={[
                      styles.checkoutButtonSubtext,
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
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>
                Add tickets to your cart to continue
              </Text>
            </View>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
    zIndex: 1000,
  },
  safeArea: {
    flex: 1,
    backgroundColor: "#000",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
    position: "relative",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    position: "absolute",
    left: 0,
    right: 0,
    textAlign: "center",
  },
  headerRight: {
    width: 40,
    alignItems: "flex-end",
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  scrollContent: {
    paddingVertical: 20,
    paddingBottom: 100, // Extra padding for the fixed footer
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.1)",
    backgroundColor: "#000",
  },
  checkoutButton: {
    paddingVertical: 18,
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
  checkoutButtonText: {
    fontSize: 18,
    fontWeight: "bold",
    fontFamily: getFont("bold"),
    marginBottom: 2,
  },
  checkoutButtonSubtext: {
    fontSize: 14,
    fontFamily: getFont("medium"),
    opacity: 0.8,
  },
  emptyState: {
    paddingVertical: 20,
    alignItems: "center",
  },
  emptyText: {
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

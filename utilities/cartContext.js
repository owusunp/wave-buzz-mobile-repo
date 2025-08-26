import React, { createContext, useContext, useState, useEffect } from "react";
import * as SecureStore from "expo-secure-store";

const CartContext = createContext(undefined);

const CART_STORAGE_KEY = "persistent_cart";

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);

  // Load cart from storage on app start
  useEffect(() => {
    loadCartFromStorage();
  }, []);

  // Save cart to storage whenever cart changes
  useEffect(() => {
    if (!loading) {
      saveCartToStorage();
    }
  }, [cart, loading]);

  const loadCartFromStorage = async () => {
    try {
      const storedCart = await SecureStore.getItemAsync(CART_STORAGE_KEY);
      if (storedCart) {
        const parsedCart = JSON.parse(storedCart);
        console.log("🛒 Loaded cart from storage:", parsedCart);
        setCart(parsedCart);
      }
    } catch (error) {
      console.error("Error loading cart from storage:", error);
    } finally {
      setLoading(false);
    }
  };

  const saveCartToStorage = async () => {
    try {
      await SecureStore.setItemAsync(CART_STORAGE_KEY, JSON.stringify(cart));
      console.log("💾 Cart saved to storage:", cart);
    } catch (error) {
      console.error("Error saving cart to storage:", error);
    }
  };

  const addToCart = (item) => {
    console.log("🛒 Adding item to cart:", item);
    setCart((prevCart) => {
      const existingItemIndex = prevCart.findIndex(
        (cartItem) => cartItem.ticketId === item.ticketId,
      );

      if (existingItemIndex >= 0) {
        // Update existing item
        const updatedCart = [...prevCart];
        updatedCart[existingItemIndex] = {
          ...updatedCart[existingItemIndex],
          quantity: item.quantity,
        };
        return updatedCart;
      } else {
        // Add new item
        return [...prevCart, item];
      }
    });
  };

  const removeFromCart = (ticketId) => {
    console.log("🗑️ Removing item from cart:", ticketId);
    setCart((prevCart) =>
      prevCart.filter((item) => item.ticketId !== ticketId),
    );
  };

  const updateCartItemQuantity = (ticketId, quantity) => {
    console.log("🔢 Updating cart item quantity:", { ticketId, quantity });
    if (quantity <= 0) {
      removeFromCart(ticketId);
    } else {
      setCart((prevCart) => {
        const existingItemIndex = prevCart.findIndex(
          (cartItem) => cartItem.ticketId === ticketId,
        );

        if (existingItemIndex >= 0) {
          const updatedCart = [...prevCart];
          updatedCart[existingItemIndex] = {
            ...updatedCart[existingItemIndex],
            quantity: quantity,
          };
          return updatedCart;
        } else {
          // This shouldn't happen in normal flow
          console.warn("Trying to update quantity for non-existent cart item");
          return prevCart;
        }
      });
    }
  };

  const clearCart = () => {
    console.log("🧹 Clearing cart");
    setCart([]);
  };

  const getCartItemCount = () => {
    return cart.reduce((total, item) => total + item.quantity, 0);
  };

  const getCartTotal = () => {
    return cart.reduce((total, item) => total + item.price * item.quantity, 0);
  };

  const getCartItemByTicketId = (ticketId) => {
    return cart.find((item) => item.ticketId === ticketId);
  };

  const getCartItemsByEventId = (eventId) => {
    return cart.filter((item) => item.eventId === eventId);
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        addToCart,
        removeFromCart,
        updateCartItemQuantity,
        clearCart,
        getCartItemCount,
        getCartTotal,
        getCartItemByTicketId,
        getCartItemsByEventId,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
};

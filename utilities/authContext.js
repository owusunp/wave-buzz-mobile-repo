import React, { createContext, useContext, useState, useEffect } from "react";
import * as SecureStore from "expo-secure-store";
import apiService from "./apiService";

const AuthContext = createContext(undefined);

export const AuthProvider = ({ children }) => {
  const [authUser, setAuthUser] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [verificationStatus, setVerificationStatus] = useState({
    hasVerifiedCampus: false,
    college: null,
    isChecked: false
  });

  useEffect(() => {
    checkAuthStatus();
  }, []);

  const checkAuthStatus = async () => {
    try {
      const isAuthenticated = await apiService.isAuthenticated();
      setAuthUser(isAuthenticated);
      
      // If authenticated, also check verification status
      if (isAuthenticated) {
        await checkVerificationStatus();
      }
    } catch (error) {
      console.error("Error checking auth status:", error);
      setAuthUser(false);
    } finally {
      setIsLoading(false);
    }
  };

  const checkVerificationStatus = async () => {
    try {
      console.log("🔄 AuthContext: Checking verification status...");
      const profileData = await apiService.account.getUserProfileOverview();
      
      const hasVerifiedCampus = !!profileData &&
        typeof profileData === "object" &&
        profileData !== null &&
        profileData !== false &&
        !!profileData.college &&
        typeof profileData.college === "string" &&
        profileData.college.trim() !== "" &&
        profileData.college.toLowerCase() !== "none" &&
        profileData.college.toLowerCase() !== "null" &&
        profileData.college.toLowerCase() !== "undefined";

      setVerificationStatus({
        hasVerifiedCampus,
        college: profileData?.college || null,
        isChecked: true
      });

      console.log("✅ AuthContext: Verification status checked:", {
        hasVerifiedCampus,
        college: profileData?.college,
        isChecked: true
      });
    } catch (error) {
      console.error("❌ AuthContext: Error checking verification status:", error);
      setVerificationStatus({
        hasVerifiedCampus: false,
        college: null,
        isChecked: true
      });
    }
  };

  const login = async (identifier, password) => {
    try {
      setIsLoading(true);
      const response = await apiService.auth.login(identifier, password);

      if (response && response.tokensSaved) {
        setAuthUser(true);
        // Check verification status after successful login
        await checkVerificationStatus();
        return { success: true, data: response };
      } else {
        return { success: false, error: "Invalid credentials" };
      }
    } catch (error) {
      // Handle different types of errors
      let errorMessage = "Login failed. Please try again.";

      if (error.response) {
        // Server responded with error status
        const status = error.response.status;
        const serverMessage =
          error.response.data?.message || error.response.data?.detail;

        switch (status) {
          case 401:
            // Don't log 401 errors as they're just user credential mistakes
            errorMessage =
              "Invalid email or password. Please check your credentials and try again.";
            break;
          case 400:
            console.error("Login error (400):", error);
            errorMessage =
              serverMessage ||
              "Invalid login information. Please check your input and try again.";
            break;
          case 429:
            console.error("Login error (429):", error);
            errorMessage =
              "Too many login attempts. Please wait a moment and try again.";
            break;
          case 500:
            console.error("Login error (500):", error);
            errorMessage = "Server error. Please try again in a moment.";
            break;
          default:
            console.error(`Login error (${status}):`, error);
            errorMessage =
              serverMessage ||
              `Login failed (Error ${status}). Please try again.`;
        }
      } else if (error.request) {
        // Network error - no response received
        console.error("Login network error:", error);
        errorMessage =
          "Network error. Please check your internet connection and try again.";
      } else {
        // Something else happened
        console.error("Login unexpected error:", error);
        errorMessage = "An unexpected error occurred. Please try again.";
      }

      return {
        success: false,
        error: errorMessage,
      };
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      setIsLoading(true);
      // Clear tokens from secure storage
      await SecureStore.deleteItemAsync("auth_token");
      await SecureStore.deleteItemAsync("refresh_token");
      // Clear user data
      await clearUserData();
      // Update auth state
      setAuthUser(false);
      // Reset verification status
      setVerificationStatus({
        hasVerifiedCampus: false,
        college: null,
        isChecked: false
      });
      return true;
    } catch (error) {
      console.error("Logout error:", error);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const getUserData = async () => {
    try {
      const userData = await SecureStore.getItemAsync("user_data");
      return userData ? JSON.parse(userData) : null;
    } catch (error) {
      console.error("Error getting user data:", error);
      return null;
    }
  };

  const setUserData = async (userData) => {
    try {
      if (userData) {
        const userDataToStore = {
          first_name: userData.first_name || userData.firstName || "User",
          identifier: userData.identifier || "",
        };
        await SecureStore.setItemAsync(
          "user_data",
          JSON.stringify(userDataToStore),
        );
        return true;
      }
      return false;
    } catch (error) {
      console.error("Error storing user data:", error);
      return false;
    }
  };

  const clearUserData = async () => {
    try {
      await SecureStore.deleteItemAsync("user_data");
      return true;
    } catch (error) {
      console.error("Error clearing user data:", error);
      return false;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        authUser,
        setAuthUser,
        isLoading,
        verificationStatus,
        checkAuthStatus,
        checkVerificationStatus,
        login,
        logout,
        getUserData,
        setUserData,
        clearUserData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

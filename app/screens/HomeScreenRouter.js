import React from "react";
import VerifiedHomeScreen from "./VerifiedHomeScreen";
import NonVerifiedHomeScreen from "./NonVerifiedHomeScreen";
import { useAuth } from "../../utilities/authContext";

/**
 * HomeScreenRouter - Conditionally renders the appropriate HomeScreen
 * based on user verification status
 * 
 * - VerifiedHomeScreen: For users with verified campus membership (shows "campus suggested" tab)
 * - NonVerifiedHomeScreen: For users without campus verification (shows "for you" tab)
 */
const HomeScreenRouter = React.memo(function HomeScreenRouter({ navigation }) {
  const { verificationStatus } = useAuth();

  // Always show a screen immediately - no loading indicator
  // If verification status not checked yet, default to NonVerifiedHomeScreen (safer default)
  if (!verificationStatus.isChecked) {
    // Show NonVerifiedHomeScreen while verification status loads in background
    return <NonVerifiedHomeScreen navigation={navigation} />;
  }

  // Route to appropriate screen based on verification status
  if (verificationStatus.hasVerifiedCampus) {
    // User has verified campus - show VerifiedHomeScreen with "campus suggested" default
    return <VerifiedHomeScreen navigation={navigation} />;
  } else {
    // User is not verified or has no campus - show NonVerifiedHomeScreen with "for you" default
    return <NonVerifiedHomeScreen navigation={navigation} />;
  }
});



export default HomeScreenRouter;

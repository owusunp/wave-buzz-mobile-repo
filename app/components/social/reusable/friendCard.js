import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import { Ionicons, SimpleLineIcons } from "@expo/vector-icons";
import { getFont } from "../../FontProvider";

const FriendCard = ({
  user,
  onPress,
  showAddButton = false,
  showOptionsButton = false,
  onAddPress,
  onOptionsPress,
  showScore = false,
}) => {
  const handlePress = () => {
    if (onPress) {
      onPress(user.username);
    }
  };

  const handleAddPress = () => {
    if (onAddPress) {
      onAddPress(user.username);
    }
  };

  const handleOptionsPress = () => {
    if (onOptionsPress) {
      onOptionsPress(user.username);
    }
  };

  return (
    <TouchableOpacity
      style={styles.friendItem}
      onPress={handlePress}
      activeOpacity={0.7}
    >
      <View style={styles.friendItemContainer}>
        <Image source={{ uri: user.profile_photo }} style={styles.avatar} />
        <View style={styles.infoContainer}>
          <Text style={[styles.fullName, { fontFamily: getFont("semibold") }]}>
            {user.first_name} {user.last_name}
          </Text>
          <Text style={[styles.username, { fontFamily: getFont("regular") }]}>
            {user.username}
          </Text>
        </View>
      </View>
      <View style={styles.friendItemButton}>
        <SimpleLineIcons name="options" size={20} color="#FFFFFF" />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  friendItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    marginBottom: 8,
  },
  friendItemContainer: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    marginRight: 12,
  },
  infoContainer: {
    flex: 1,
  },
  fullName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: 2,
  },
  username: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.7)",
    marginBottom: 2,
  },
  score: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.6)",
  },
  friendItemButton: {
    alignItems: "center",
  },
  addButton: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    padding: 8,
    borderRadius: 20,
  },
  optionsButton: {
    padding: 8,
    marginLeft: 8,
  },
});

export default FriendCard;

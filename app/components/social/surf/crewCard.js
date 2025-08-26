import React from "react";
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { getFont } from "../../FontProvider";

const CrewCard = ({
  crew,
  onPress,
  showRequestButton,
  onRequest,
  requestStatus,
  requestLoading,
}) => {
  if (!crew) return null;
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPress && onPress(crew)}
    >
      <Image source={{ uri: crew.crew_image }} style={styles.image} />
      <View style={styles.infoContainer}>
        <View style={styles.crewNameDetail}>
          <Text style={styles.name} numberOfLines={1} ellipsizeMode="tail">
            {crew.name}
          </Text>
        </View>

        {showRequestButton && (
          <View style={styles.requestRow}>
            <TouchableOpacity
              style={[
                styles.requestButton,
                (requestStatus === "pending" || requestStatus === "member") &&
                  styles.requestedButton,
              ]}
              onPress={onRequest}
              disabled={
                requestStatus === "pending" ||
                requestStatus === "member" ||
                requestLoading
              }
            >
              {requestLoading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.requestButtonText}>
                  {requestStatus === "pending"
                    ? "Sent"
                    : requestStatus === "member"
                      ? "Member"
                      : "Request"}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  image: {
    width: 70,
    height: 70,
    borderRadius: 35,
    marginRight: 16,
    backgroundColor: "#eee",
    resizeMode: "cover",
  },
  infoContainer: {
    flex: 1,
    justifyContent: "space-between",
    display: "flex",
    flexDirection: "row",
  },
  crewNameDetail: {
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    gap: 4,
    maxWidth: 140, // or flexShrink: 1 for more flexibility
  },
  name: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    fontFamily: getFont("bold"),
    // marginBottom: 2,
    maxWidth: 140,
  },
  memberCount: {
    fontSize: 14,
    color: "#fff",
    opacity: 0.7,
    fontFamily: getFont("regular"),
  },
  score: {
    fontSize: 13,
    color: "#FFD700",
    fontFamily: getFont("semibold"),
    marginTop: 2,
  },
  requestRow: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
  },
  requestButton: {
    backgroundColor: "#008d95",
    borderRadius: 25,
    paddingVertical: 15,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  // Style for requested state
  requestedButton: {
    backgroundColor: "#aaa",
  },
  requestButtonText: {
    color: "#fff",
    fontSize: 14,
    fontFamily: getFont("semibold"),
  },
});

export default CrewCard;

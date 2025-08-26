import React, { useState, useEffect, useRef } from "react";
import { Image, ActivityIndicator, View, Animated } from "react-native";
import globalCache from "../../tools/cache";

/**
 * CachedImage Component
 *
 * Features:
 * - Persistent image caching with FileSystem
 * - Progressive loading with fade-in animation
 * - Automatic retry on failure
 * - Memory optimization
 * - Background preloading
 * - Graceful fallback
 */

const CachedImage = ({
  source,
  style,
  resizeMode = "cover",
  priority = "normal",
  showLoader = true,
  fadeDuration = 300,
  retryCount = 2,
  onLoad,
  onError,
  onLoadStart,
  onLoadEnd,
  placeholder = null,
  ...props
}) => {
  const [imageUri, setImageUri] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retryAttempts, setRetryAttempts] = useState(0);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const mounted = useRef(true);

  const originalUri = source?.uri || source;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (originalUri) {
      loadImage();
    }
  }, [originalUri, retryAttempts]);

  const loadImage = async () => {
    if (!originalUri || !mounted.current) return;

    try {
      setLoading(true);
      setError(false);

      if (onLoadStart) {
        onLoadStart();
      }

      // Get cached image URI
      const cachedUri = await globalCache.getCachedImageUri(originalUri);

      if (mounted.current) {
        // If cache failed but we have the original URI, use it as fallback
        if (!cachedUri && originalUri) {
          console.log(
            "Cache failed, using original URI as fallback:",
            originalUri,
          );
          setImageUri(originalUri);
        } else {
          setImageUri(cachedUri);
        }
      }
    } catch (err) {
      console.error("Error loading cached image:", err);

      if (mounted.current) {
        // Fallback to original URI if cache completely fails
        setImageUri(originalUri);
      }
    }
  };

  const handleImageLoad = () => {
    if (!mounted.current) return;

    setLoading(false);
    setError(false);

    // Fade in animation
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: fadeDuration,
      useNativeDriver: true,
    }).start();

    if (onLoad) {
      onLoad();
    }

    if (onLoadEnd) {
      onLoadEnd();
    }
  };

  const handleImageError = (errorEvent) => {
    if (!mounted.current) return;

    setLoading(false);
    setError(true);

    // Log detailed error information
    console.error("CachedImage error:", {
      originalUri,
      imageUri,
      retryAttempts,
      error: errorEvent?.nativeEvent?.error || errorEvent,
    });

    // Retry logic
    if (retryAttempts < retryCount) {
      console.log(
        `Retrying image load (${retryAttempts + 1}/${retryCount}):`,
        originalUri,
      );
      setTimeout(
        () => {
          if (mounted.current) {
            setRetryAttempts((prev) => prev + 1);
          }
        },
        1000 * Math.pow(2, retryAttempts),
      ); // Exponential backoff
    } else {
      console.warn("Max retry attempts reached for image:", originalUri);
    }

    if (onError) {
      onError(errorEvent);
    }

    if (onLoadEnd) {
      onLoadEnd();
    }
  };

  const handleImageLoadStart = () => {
    setLoading(true);

    if (onLoadStart) {
      onLoadStart();
    }
  };

  // If no URI, return placeholder or null
  if (!originalUri) {
    return placeholder || null;
  }

  return (
    <View style={style}>
      {/* Show placeholder while loading */}
      {loading && placeholder && (
        <View
          style={[
            style,
            {
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
            },
          ]}
        >
          {placeholder}
        </View>
      )}

      {/* Show loader */}
      {loading && showLoader && !placeholder && (
        <View
          style={[
            style,
            {
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              justifyContent: "center",
              alignItems: "center",
              backgroundColor: "rgba(0, 0, 0, 0.1)",
            },
          ]}
        >
          <ActivityIndicator color="rgba(255, 255, 255, 0.7)" size="small" />
        </View>
      )}

      {/* Main image */}
      {imageUri && (
        <Animated.View style={{ opacity: fadeAnim }}>
          <Image
            source={{ uri: imageUri }}
            style={style}
            resizeMode={resizeMode}
            onLoad={handleImageLoad}
            onError={handleImageError}
            onLoadStart={handleImageLoadStart}
            {...props}
          />
        </Animated.View>
      )}
    </View>
  );
};

export default CachedImage;

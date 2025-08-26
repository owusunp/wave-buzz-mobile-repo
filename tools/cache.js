import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Global Cache Manager
 *
 * Features:
 * - Persistent storage with AsyncStorage
 * - Configurable cache expiry times
 * - Smart background refresh
 * - Optimistic updates
 * - Batch operations
 * - Automatic cleanup
 * - Multiple cache strategies
 * - Image caching with base64 encoding
 */

class GlobalCacheManager {
  constructor() {
    this.memoryCache = new Map();
    this.imageCache = new Map();
    this.activeRequests = new Map();
    this.activeImageRequests = new Map();
    this.listeners = new Map();
    this.defaultExpiry = 5 * 60 * 1000; // 5 minutes
    this.imageExpiry = 24 * 60 * 60 * 1000; // 24 hours for images
    this.maxMemoryItems = 100; // Maximum items in memory cache
    this.maxImageMemoryItems = 50; // Maximum images in memory cache
    this.maxImageSize = 5 * 1024 * 1024; // 5MB max per image
    this.cleanupInterval = null;
    this.startCleanupTimer();
  }

  // Cache key generators
  static keys = {
    events: "homescreen_events",
    suggestedEvents: "homescreen_suggested_events",
    eventDetails: (eventId) => `event_details_${eventId}`,
    eventPhotos: (eventId) => `event_photos_${eventId}`,
    eventGuestList: (eventId) => `event_guestlist_${eventId}`,
    eventGuestListPreview: (eventId) => `event_guestlist_preview_${eventId}`,
    eventFavorite: (eventId) => `event_favorite_${eventId}`,
    profile: "user_profile",
    profilePreferences: "user_preferences",
    preferencesCompleted: "preferences_completed",
    searchResults: (query) => `search_results_${query}`,
    searchHistory: "search_history",
    image: (url) => `image_${this.hashUrl(url)}`,
  };

  // Cache expiry configurations
  static expiry = {
    events: 5 * 60 * 1000, // 5 minutes
    suggestedEvents: 10 * 60 * 1000, // 10 minutes
    eventDetails: 10 * 60 * 1000, // 10 minutes
    eventPhotos: 30 * 60 * 1000, // 30 minutes
    eventGuestList: 5 * 60 * 1000, // 5 minutes
    eventFavorite: 2 * 60 * 1000, // 2 minutes
    profile: 10 * 60 * 1000, // 10 minutes
    preferences: 60 * 60 * 1000, // 1 hour
    search: 10 * 60 * 1000, // 10 minutes
    images: 7 * 24 * 60 * 60 * 1000, // 7 days
    default: 5 * 60 * 1000, // 5 minutes
  };

  /**
   * Hash URL for consistent cache key generation
   */
  static hashUrl(url) {
    let hash = 0;
    for (let i = 0; i < url.length; i++) {
      const char = url.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString();
  }

  /**
   * Convert image URL to base64 data URI
   */
  async downloadImageAsBase64(url) {
    try {
      console.log("Downloading image:", url);
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const blob = await response.blob();
      console.log("Image downloaded, size:", blob.size, "bytes");

      // Check size limit
      if (blob.size > this.maxImageSize) {
        console.warn(
          `Image too large (${blob.size} bytes), skipping cache:`,
          url,
        );
        return null;
      }

      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          console.log("Image converted to base64 successfully");
          resolve(reader.result);
        };
        reader.onerror = (error) => {
          console.error("FileReader error:", error);
          reject(error);
        };
        reader.readAsDataURL(blob);
      });
    } catch (error) {
      console.error("Error downloading image as base64:", error);
      return null;
    }
  }

  /**
   * Cache image from URL
   */
  async cacheImage(url, options = {}) {
    if (!url) return url;

    const {
      expiryTime = this.imageExpiry,
      priority = "normal", // 'high', 'normal', 'low'
    } = options;

    try {
      // Check if already being downloaded
      const activeRequest = this.activeImageRequests.get(url);
      if (activeRequest) {
        return await activeRequest;
      }

      // Check memory cache first
      const memoryImage = this.imageCache.get(url);
      if (memoryImage && !this.isImageExpired(memoryImage, expiryTime)) {
        return memoryImage.dataUri;
      }

      // Check AsyncStorage cache
      const imageKey = `image_${GlobalCacheManager.hashUrl(url)}`;
      const imageData = await AsyncStorage.getItem(imageKey);

      if (imageData) {
        try {
          const parsed = JSON.parse(imageData);
          if (!this.isImageExpired(parsed, expiryTime)) {
            // Update memory cache
            this.imageCache.set(url, parsed);

            // Clean up image memory cache if needed
            if (this.imageCache.size > this.maxImageMemoryItems) {
              this.cleanupImageMemoryCache();
            }

            return parsed.dataUri;
          }
        } catch (parseError) {
          console.warn("Error parsing cached image data:", parseError);
        }
      }

      // Download and cache image
      const downloadPromise = this.downloadAndCacheImage(
        url,
        imageKey,
        expiryTime,
      );
      this.activeImageRequests.set(url, downloadPromise);

      try {
        const result = await downloadPromise;
        return result;
      } finally {
        this.activeImageRequests.delete(url);
      }
    } catch (error) {
      console.error("Error caching image:", error);
      return url; // Fallback to original URL
    }
  }

  /**
   * Download and cache image
   */
  async downloadAndCacheImage(url, imageKey, expiryTime) {
    try {
      const timestamp = Date.now();

      // Download image as base64
      const dataUri = await this.downloadImageAsBase64(url);

      if (!dataUri) {
        return url; // Fallback to original URL
      }

      const imageData = {
        originalUrl: url,
        dataUri,
        timestamp,
        size: dataUri.length,
      };

      // Save to AsyncStorage
      await AsyncStorage.setItem(imageKey, JSON.stringify(imageData));

      // Update memory cache
      this.imageCache.set(url, imageData);

      // Clean up image memory cache if needed
      if (this.imageCache.size > this.maxImageMemoryItems) {
        this.cleanupImageMemoryCache();
      }

      return dataUri;
    } catch (error) {
      console.error("Error downloading and caching image:", error);
      return url; // Fallback to original URL
    }
  }

  /**
   * Check if image is expired
   */
  isImageExpired(imageData, expiryTime) {
    return Date.now() - imageData.timestamp > expiryTime;
  }

  /**
   * Preload images for better performance
   */
  async preloadImages(urls, options = {}) {
    const { concurrency = 3, priority = "low", onProgress = null } = options;

    const chunks = [];
    for (let i = 0; i < urls.length; i += concurrency) {
      chunks.push(urls.slice(i, i + concurrency));
    }

    let completed = 0;
    const results = [];

    for (const chunk of chunks) {
      const chunkResults = await Promise.allSettled(
        chunk.map((url) => this.cacheImage(url, { priority })),
      );

      results.push(...chunkResults);
      completed += chunk.length;

      if (onProgress) {
        onProgress(completed, urls.length);
      }
    }

    return results;
  }

  /**
   * Get cached image or original URL
   */
  async getCachedImageUri(url) {
    if (!url) return null;

    try {
      console.log("Getting cached image URI:", url);

      // Check memory cache first
      const memoryImage = this.imageCache.get(url);
      if (memoryImage && !this.isImageExpired(memoryImage, this.imageExpiry)) {
        console.log("Image found in memory cache");
        return memoryImage.dataUri;
      }

      // Check AsyncStorage
      const imageKey = `image_${GlobalCacheManager.hashUrl(url)}`;
      const imageData = await AsyncStorage.getItem(imageKey);

      if (imageData) {
        try {
          const parsed = JSON.parse(imageData);
          if (!this.isImageExpired(parsed, this.imageExpiry)) {
            console.log("Image found in AsyncStorage cache");
            // Update memory cache
            this.imageCache.set(url, parsed);
            return parsed.dataUri;
          } else {
            console.log("Cached image is expired");
          }
        } catch (parseError) {
          console.warn("Error parsing cached image data:", parseError);
        }
      }

      // If not cached or expired, try to cache it now
      console.log("Image not cached, attempting to cache:", url);
      const cachedUri = await this.cacheImage(url, { priority: "high" });
      console.log("Cache result:", cachedUri ? "success" : "failed");
      return cachedUri;
    } catch (error) {
      console.error("Error getting cached image:", error);
      return url;
    }
  }

  /**
   * Clear image cache
   */
  async clearImageCache() {
    try {
      this.imageCache.clear();

      // Get all image cache keys
      const allKeys = await AsyncStorage.getAllKeys();
      const imageKeys = allKeys.filter((key) => key.startsWith("image_"));

      if (imageKeys.length > 0) {
        await AsyncStorage.multiRemove(imageKeys);
      }

      return true;
    } catch (error) {
      console.error("Error clearing image cache:", error);
      return false;
    }
  }

  /**
   * Get image cache statistics
   */
  async getImageCacheStats() {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const imageKeys = allKeys.filter((key) => key.startsWith("image_"));

      let totalSize = 0;
      let totalImages = 0;

      for (const key of imageKeys) {
        try {
          const data = await AsyncStorage.getItem(key);
          if (data) {
            const parsed = JSON.parse(data);
            totalSize += parsed.size || 0;
            totalImages++;
          }
        } catch (error) {
          console.warn("Error reading image cache item:", error);
        }
      }

      return {
        totalImages,
        totalSize,
        memoryImages: this.imageCache.size,
        storageKeys: imageKeys.length,
      };
    } catch (error) {
      console.error("Error getting image cache stats:", error);
      return null;
    }
  }

  /**
   * Generate cache key with timestamp
   */
  getCacheKey(key) {
    return `cache_${key}`;
  }

  getTimestampKey(key) {
    return `timestamp_${key}`;
  }

  /**
   * Get cached data with expiry check
   */
  async get(key, expiryTime = null) {
    try {
      // Check memory cache first
      const memoryData = this.memoryCache.get(key);
      if (memoryData) {
        const isExpired =
          Date.now() - memoryData.timestamp >
          (expiryTime || this.defaultExpiry);
        if (!isExpired) {
          return {
            data: memoryData.data,
            timestamp: memoryData.timestamp,
            isExpired: false,
            source: "memory",
          };
        }
      }

      // Check AsyncStorage
      const cacheKey = this.getCacheKey(key);
      const timestampKey = this.getTimestampKey(key);

      const [cachedData, timestamp] = await Promise.all([
        AsyncStorage.getItem(cacheKey),
        AsyncStorage.getItem(timestampKey),
      ]);

      if (cachedData && timestamp) {
        const data = JSON.parse(cachedData);
        const cacheTime = parseInt(timestamp);
        const age = Date.now() - cacheTime;
        const isExpired = age > (expiryTime || this.defaultExpiry);

        // Update memory cache
        this.memoryCache.set(key, {
          data,
          timestamp: cacheTime,
        });

        return {
          data,
          timestamp: cacheTime,
          isExpired,
          age,
          source: "storage",
        };
      }

      return null;
    } catch (error) {
      console.error(`Error getting cache for key ${key}:`, error);
      return null;
    }
  }

  /**
   * Set cached data with automatic expiry
   */
  async set(key, data, expiryTime = null) {
    try {
      const timestamp = Date.now();
      const cacheKey = this.getCacheKey(key);
      const timestampKey = this.getTimestampKey(key);

      // Update memory cache with size management
      this.memoryCache.set(key, {
        data,
        timestamp,
      });

      // Clean up memory cache if it gets too large
      if (this.memoryCache.size > this.maxMemoryItems) {
        this.cleanupMemoryCache();
      }

      // Update AsyncStorage
      await Promise.all([
        AsyncStorage.setItem(cacheKey, JSON.stringify(data)),
        AsyncStorage.setItem(timestampKey, timestamp.toString()),
      ]);

      // Notify listeners
      this.notifyListeners(key, data);

      return true;
    } catch (error) {
      console.error(`Error setting cache for key ${key}:`, error);
      return false;
    }
  }

  /**
   * Clean up memory cache when it gets too large
   */
  cleanupMemoryCache() {
    try {
      const entries = Array.from(this.memoryCache.entries());

      // Sort by timestamp (oldest first)
      entries.sort((a, b) => a[1].timestamp - b[1].timestamp);

      // Remove oldest items until we're under the limit
      const itemsToRemove = entries.length - this.maxMemoryItems + 10; // Remove extra to prevent frequent cleanup

      for (let i = 0; i < itemsToRemove && i < entries.length; i++) {
        this.memoryCache.delete(entries[i][0]);
      }

      console.log(
        `Memory cache cleanup: removed ${Math.min(itemsToRemove, entries.length)} items`,
      );
    } catch (error) {
      console.error("Error cleaning up memory cache:", error);
    }
  }

  /**
   * Clean up image memory cache when it gets too large
   */
  cleanupImageMemoryCache() {
    try {
      const entries = Array.from(this.imageCache.entries());

      // Sort by timestamp (oldest first)
      entries.sort((a, b) => a[1].timestamp - b[1].timestamp);

      // Remove oldest items until we're under the limit
      const itemsToRemove = entries.length - this.maxImageMemoryItems + 5; // Remove extra to prevent frequent cleanup

      for (let i = 0; i < itemsToRemove && i < entries.length; i++) {
        this.imageCache.delete(entries[i][0]);
      }

      console.log(
        `Image memory cache cleanup: removed ${Math.min(itemsToRemove, entries.length)} items`,
      );
    } catch (error) {
      console.error("Error cleaning up image memory cache:", error);
    }
  }

  /**
   * Smart fetch with caching
   * Returns cached data immediately if available, then fetches fresh data in background
   */
  async fetchWithCache(key, fetchFunction, options = {}) {
    const {
      expiryTime = this.defaultExpiry,
      forceRefresh = false,
      showLoader = true,
      backgroundRefresh = true,
    } = options;

    try {
      // Check if there's already an active request for this key
      const activeRequest = this.activeRequests.get(key);
      if (activeRequest) {
        return await activeRequest;
      }

      // Get cached data
      const cachedResult = await this.get(key, expiryTime);

      if (cachedResult && !forceRefresh) {
        // Return cached data immediately
        const result = {
          data: cachedResult.data,
          isLoading: false,
          isRefreshing: false,
          source: cachedResult.source,
          timestamp: cachedResult.timestamp,
        };

        // If data is expired, fetch fresh data in background
        if (cachedResult.isExpired && backgroundRefresh) {
          this.fetchInBackground(key, fetchFunction, expiryTime);
        }

        return result;
      }

      // No cache or forced refresh - fetch fresh data
      const fetchPromise = this.performFetch(key, fetchFunction, expiryTime);
      this.activeRequests.set(key, fetchPromise);

      const result = await fetchPromise;
      this.activeRequests.delete(key);

      return result;
    } catch (error) {
      this.activeRequests.delete(key);
      throw error;
    }
  }

  /**
   * Perform the actual fetch operation
   */
  async performFetch(key, fetchFunction, expiryTime) {
    try {
      const data = await fetchFunction();
      await this.set(key, data, expiryTime);

      return {
        data,
        isLoading: false,
        isRefreshing: false,
        source: "api",
        timestamp: Date.now(),
      };
    } catch (error) {
      console.error(`Error fetching data for key ${key}:`, error);

      // Try to return stale cache if available
      const cachedResult = await this.get(key, Infinity); // No expiry check
      if (cachedResult) {
        return {
          data: cachedResult.data,
          isLoading: false,
          isRefreshing: false,
          source: "stale_cache",
          timestamp: cachedResult.timestamp,
          error,
        };
      }

      throw error;
    }
  }

  /**
   * Fetch fresh data in background without blocking UI
   */
  async fetchInBackground(key, fetchFunction, expiryTime) {
    try {
      const data = await fetchFunction();
      await this.set(key, data, expiryTime);
      console.log(`Background refresh completed for ${key}`);
    } catch (error) {
      console.warn(`Background refresh failed for ${key}:`, error);
    }
  }

  /**
   * Batch operations for multiple cache keys
   */
  async getBatch(keys) {
    try {
      const results = await Promise.all(
        keys.map(async ({ key, expiryTime }) => ({
          key,
          result: await this.get(key, expiryTime),
        })),
      );

      return results.reduce((acc, { key, result }) => {
        acc[key] = result;
        return acc;
      }, {});
    } catch (error) {
      console.error("Error in batch get:", error);
      return {};
    }
  }

  async setBatch(items) {
    try {
      const promises = items.map(({ key, data, expiryTime }) =>
        this.set(key, data, expiryTime),
      );
      await Promise.all(promises);
      return true;
    } catch (error) {
      console.error("Error in batch set:", error);
      return false;
    }
  }

  /**
   * Optimistic updates
   */
  async optimisticUpdate(key, updateFunction, revertFunction) {
    try {
      const cachedResult = await this.get(key);
      if (!cachedResult) return false;

      const originalData = cachedResult.data;
      const optimisticData = updateFunction(originalData);

      // Apply optimistic update
      await this.set(key, optimisticData);

      return {
        revert: async () => {
          await this.set(key, originalData);
        },
        originalData,
        optimisticData,
      };
    } catch (error) {
      console.error("Error in optimistic update:", error);
      return false;
    }
  }

  /**
   * Subscribe to cache changes
   */
  subscribe(key, callback) {
    if (!this.listeners.has(key)) {
      this.listeners.set(key, new Set());
    }
    this.listeners.get(key).add(callback);

    // Return unsubscribe function
    return () => {
      const keyListeners = this.listeners.get(key);
      if (keyListeners) {
        keyListeners.delete(callback);
        if (keyListeners.size === 0) {
          this.listeners.delete(key);
        }
      }
    };
  }

  /**
   * Notify listeners of cache changes
   */
  notifyListeners(key, data) {
    const keyListeners = this.listeners.get(key);
    if (keyListeners) {
      keyListeners.forEach((callback) => {
        try {
          callback(data);
        } catch (error) {
          console.error("Error in cache listener:", error);
        }
      });
    }
  }

  /**
   * Delete cached data
   */
  async delete(key) {
    try {
      this.memoryCache.delete(key);

      const cacheKey = this.getCacheKey(key);
      const timestampKey = this.getTimestampKey(key);

      await Promise.all([
        AsyncStorage.removeItem(cacheKey),
        AsyncStorage.removeItem(timestampKey),
      ]);

      this.notifyListeners(key, null);
      return true;
    } catch (error) {
      console.error(`Error deleting cache for key ${key}:`, error);
      return false;
    }
  }

  /**
   * Clear all cache
   */
  async clear() {
    try {
      this.memoryCache.clear();
      this.activeRequests.clear();

      // Get all cache keys
      const allKeys = await AsyncStorage.getAllKeys();
      const cacheKeys = allKeys.filter(
        (key) =>
          key.startsWith("cache_") ||
          key.startsWith("timestamp_") ||
          key.startsWith("image_"),
      );

      if (cacheKeys.length > 0) {
        await AsyncStorage.multiRemove(cacheKeys);
      }

      // Clear image cache
      await this.clearImageCache();

      // Notify all listeners
      this.listeners.forEach((listeners, key) => {
        listeners.forEach((callback) => {
          try {
            callback(null);
          } catch (error) {
            console.error("Error in cache listener during clear:", error);
          }
        });
      });

      return true;
    } catch (error) {
      console.error("Error clearing cache:", error);
      return false;
    }
  }

  /**
   * Get cache statistics
   */
  async getStats() {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const cacheKeys = allKeys.filter((key) => key.startsWith("cache_"));

      let totalSize = 0;
      const keyInfo = await Promise.all(
        cacheKeys.map(async (key) => {
          const data = await AsyncStorage.getItem(key);
          const size = data ? data.length : 0;
          totalSize += size;
          return { key, size };
        }),
      );

      const imageStats = await this.getImageCacheStats();

      return {
        totalKeys: cacheKeys.length,
        totalSize,
        memoryKeys: this.memoryCache.size,
        activeRequests: this.activeRequests.size,
        keyInfo,
        images: imageStats,
      };
    } catch (error) {
      console.error("Error getting cache stats:", error);
      return null;
    }
  }

  /**
   * Cleanup expired cache entries
   */
  async cleanup() {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const timestampKeys = allKeys.filter((key) =>
        key.startsWith("timestamp_"),
      );

      const expiredKeys = [];

      for (const timestampKey of timestampKeys) {
        const timestamp = await AsyncStorage.getItem(timestampKey);
        if (timestamp) {
          const age = Date.now() - parseInt(timestamp);
          if (age > 24 * 60 * 60 * 1000) {
            // 24 hours
            const cacheKey = timestampKey.replace("timestamp_", "cache_");
            expiredKeys.push(cacheKey, timestampKey);
          }
        }
      }

      // Cleanup expired images
      const imageKeys = allKeys.filter((key) => key.startsWith("image_"));
      for (const imageKey of imageKeys) {
        try {
          const data = await AsyncStorage.getItem(imageKey);
          if (data) {
            const parsed = JSON.parse(data);
            if (Date.now() - parsed.timestamp > this.imageExpiry) {
              expiredKeys.push(imageKey);
            }
          }
        } catch (error) {
          // If we can't parse the data, consider it expired
          expiredKeys.push(imageKey);
        }
      }

      if (expiredKeys.length > 0) {
        await AsyncStorage.multiRemove(expiredKeys);
        console.log(`Cleaned up ${expiredKeys.length} expired cache entries`);
      }

      // Cleanup memory cache
      this.memoryCache.forEach((value, key) => {
        if (Date.now() - value.timestamp > 24 * 60 * 60 * 1000) {
          this.memoryCache.delete(key);
        }
      });

      // Cleanup image memory cache
      this.imageCache.forEach((value, key) => {
        if (Date.now() - value.timestamp > this.imageExpiry) {
          this.imageCache.delete(key);
        }
      });
    } catch (error) {
      console.error("Error during cache cleanup:", error);
    }
  }

  /**
   * Start automatic cleanup timer
   */
  startCleanupTimer() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }

    // Run cleanup every hour
    this.cleanupInterval = setInterval(
      () => {
        this.cleanup();
      },
      60 * 60 * 1000,
    );
  }

  /**
   * Stop cleanup timer
   */
  stopCleanupTimer() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  /**
   * Invalidate cache for specific patterns
   */
  async invalidatePattern(pattern) {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const matchingKeys = allKeys.filter((key) => key.includes(pattern));

      if (matchingKeys.length > 0) {
        await AsyncStorage.multiRemove(matchingKeys);
      }

      // Also clear from memory cache
      this.memoryCache.forEach((value, key) => {
        if (key.includes(pattern)) {
          this.memoryCache.delete(key);
        }
      });

      console.log(
        `Invalidated ${matchingKeys.length} cache entries matching pattern: ${pattern}`,
      );
      return true;
    } catch (error) {
      console.error("Error invalidating cache pattern:", error);
      return false;
    }
  }
}

// Create singleton instance
const globalCache = new GlobalCacheManager();

export default globalCache;

// Export specific cache functions for convenience
export const {
  get: getCache,
  set: setCache,
  fetchWithCache,
  delete: deleteCache,
  clear: clearCache,
  subscribe: subscribeToCache,
  optimisticUpdate,
  getBatch,
  setBatch,
  getStats,
  cleanup,
  invalidatePattern,
  cacheImage,
  getCachedImageUri,
  preloadImages,
  clearImageCache,
  getImageCacheStats,
} = globalCache;

// Export cache keys for type safety
export const CACHE_KEYS = GlobalCacheManager.keys;
export const CACHE_EXPIRY = GlobalCacheManager.expiry;

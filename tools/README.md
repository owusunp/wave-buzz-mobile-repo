# Global Cache System

This is a comprehensive caching solution for the mobile app that provides persistent storage, smart background refresh, and optimistic updates.

## Features

- **Persistent Storage**: Uses AsyncStorage for data persistence across app sessions
- **Memory Cache**: Fast in-memory cache for frequently accessed data
- **Background Refresh**: Automatically fetches fresh data in the background
- **Optimistic Updates**: Immediate UI updates with fallback on API failure
- **Smart Expiry**: Configurable cache expiry times for different data types
- **Batch Operations**: Efficient batch get/set operations
- **Automatic Cleanup**: Removes expired cache entries automatically
- **Subscription System**: Real-time cache updates via listeners

## Quick Start

```javascript
import globalCache, { CACHE_KEYS, CACHE_EXPIRY } from "../tools/cache";

// Fetch data with caching
const result = await globalCache.fetchWithCache(
  CACHE_KEYS.events,
  async () => {
    const response = await apiService.explore.exploreEvents();
    return response.events;
  },
  {
    expiryTime: CACHE_EXPIRY.events,
    backgroundRefresh: true,
  },
);

// Use the cached data
setEvents(result.data);
```

## Cache Keys

Pre-defined cache keys for different data types:

```javascript
CACHE_KEYS.events; // Home screen events
CACHE_KEYS.eventDetails(eventId); // Event details
CACHE_KEYS.eventPhotos(eventId); // Event photos existence
CACHE_KEYS.eventGuestList(eventId); // Guest list existence
CACHE_KEYS.eventGuestListPreview(eventId); // Guest list preview
CACHE_KEYS.eventFavorite(eventId); // Favorite status
CACHE_KEYS.profile; // User profile
CACHE_KEYS.profilePreferences; // User preferences
CACHE_KEYS.preferencesCompleted; // Preferences completion status
CACHE_KEYS.searchResults(query); // Search results
CACHE_KEYS.searchHistory; // Search history
```

## Cache Expiry Times

Default expiry times for different data types:

```javascript
CACHE_EXPIRY.events; // 5 minutes
CACHE_EXPIRY.eventDetails; // 10 minutes
CACHE_EXPIRY.eventPhotos; // 30 minutes
CACHE_EXPIRY.eventGuestList; // 5 minutes
CACHE_EXPIRY.eventFavorite; // 2 minutes
CACHE_EXPIRY.profile; // 10 minutes
CACHE_EXPIRY.preferences; // 1 hour
CACHE_EXPIRY.search; // 10 minutes
CACHE_EXPIRY.default; // 5 minutes
```

## Usage Examples

### Basic Caching

```javascript
// Load events with caching
const loadEvents = async () => {
  try {
    const result = await globalCache.fetchWithCache(
      CACHE_KEYS.events,
      async () => {
        const response = await apiService.explore.exploreEvents();
        return response.events || [];
      },
      {
        expiryTime: CACHE_EXPIRY.events,
        backgroundRefresh: true,
      },
    );

    setEvents(result.data);
    setLoading(false);
  } catch (error) {
    setError("Failed to load events");
    setLoading(false);
  }
};
```

### Optimistic Updates

```javascript
// Toggle favorite with optimistic update
const handleToggleFavorite = async () => {
  try {
    const newStatus = !isFavorite;

    // Optimistic update
    const optimisticUpdate = await globalCache.optimisticUpdate(
      CACHE_KEYS.eventFavorite(eventId),
      (currentValue) => newStatus,
    );

    // Update UI immediately
    setIsFavorite(newStatus);

    // Make API call
    await apiService.explore.toggleFavorite(eventId);

    // Confirm cache update
    await globalCache.set(
      CACHE_KEYS.eventFavorite(eventId),
      newStatus,
      CACHE_EXPIRY.eventFavorite,
    );
  } catch (error) {
    // Revert on error
    setIsFavorite(!newStatus);
    if (optimisticUpdate) {
      await optimisticUpdate.revert();
    }
  }
};
```

### Cache Subscriptions

```javascript
// Subscribe to cache updates
useEffect(() => {
  const unsubscribe = globalCache.subscribe(CACHE_KEYS.events, (newEvents) => {
    if (newEvents && Array.isArray(newEvents)) {
      setEvents(newEvents);
      setBackgroundFetching(false);
    }
  });

  return unsubscribe;
}, []);
```

### Batch Operations

```javascript
// Batch get multiple cache keys
const eventData = await globalCache.getBatch([
  {
    key: CACHE_KEYS.eventDetails(eventId),
    expiryTime: CACHE_EXPIRY.eventDetails,
  },
  {
    key: CACHE_KEYS.eventPhotos(eventId),
    expiryTime: CACHE_EXPIRY.eventPhotos,
  },
  {
    key: CACHE_KEYS.eventGuestList(eventId),
    expiryTime: CACHE_EXPIRY.eventGuestList,
  },
]);

// Batch set multiple cache entries
await globalCache.setBatch([
  {
    key: CACHE_KEYS.eventDetails(eventId),
    data: eventDetails,
    expiryTime: CACHE_EXPIRY.eventDetails,
  },
  {
    key: CACHE_KEYS.eventPhotos(eventId),
    data: photosExist,
    expiryTime: CACHE_EXPIRY.eventPhotos,
  },
]);
```

### Manual Cache Control

```javascript
// Get cache data manually
const cachedData = await globalCache.get(
  CACHE_KEYS.events,
  CACHE_EXPIRY.events,
);
if (cachedData && !cachedData.isExpired) {
  setEvents(cachedData.data);
}

// Set cache data manually
await globalCache.set(CACHE_KEYS.events, eventsData, CACHE_EXPIRY.events);

// Delete specific cache
await globalCache.delete(CACHE_KEYS.events);

// Clear all cache
await globalCache.clear();
```

## Integration Examples

### HomeScreen Integration

```javascript
import globalCache, { CACHE_KEYS, CACHE_EXPIRY } from '../../tools/cache';

const HomeScreen = ({ navigation }) => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadEvents = async () => {
    try {
      const result = await globalCache.fetchWithCache(
        CACHE_KEYS.events,
        async () => {
          const response = await apiService.explore.exploreEvents();
          return response.events || [];
        },
        {
          expiryTime: CACHE_EXPIRY.events,
          backgroundRefresh: true
        }
      );

      setEvents(result.data);
      setLoading(false);
    } catch (error) {
      setError("Failed to load events");
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  // Subscribe to cache updates
  useEffect(() => {
    const unsubscribe = globalCache.subscribe(CACHE_KEYS.events, (newEvents) => {
      if (newEvents && Array.isArray(newEvents)) {
        setEvents(newEvents);
      }
    });

    return unsubscribe;
  }, []);

  return (
    // Your component JSX
  );
};
```

### EventDetails Integration

```javascript
import globalCache, { CACHE_KEYS, CACHE_EXPIRY } from '../../../tools/cache';

const EventDetailsScreen = ({ route }) => {
  const { eventId } = route.params;
  const [event, setEvent] = useState(null);

  const loadEventDetails = async () => {
    try {
      const eventResult = await globalCache.fetchWithCache(
        CACHE_KEYS.eventDetails(eventId),
        async () => {
          const response = await apiService.explore.getEventDetails(eventId);
          return response.event;
        },
        {
          expiryTime: CACHE_EXPIRY.eventDetails,
          backgroundRefresh: true
        }
      );

      setEvent(eventResult.data);
    } catch (error) {
      setError("Failed to load event details");
    }
  };

  useEffect(() => {
    loadEventDetails();
  }, [eventId]);

  return (
    // Your component JSX
  );
};
```

## Best Practices

1. **Always use background refresh** for better UX
2. **Subscribe to cache updates** for real-time UI updates
3. **Use optimistic updates** for immediate feedback
4. **Handle errors gracefully** with fallback to cached data
5. **Use appropriate expiry times** for different data types
6. **Batch operations** when loading multiple related data

## Cache Statistics

```javascript
// Get cache statistics
const stats = await globalCache.getStats();
console.log("Cache Stats:", stats);
// {
//   totalKeys: 15,
//   totalSize: 1024000,
//   memoryKeys: 8,
//   activeRequests: 2,
//   keyInfo: [...]
// }
```

## Cache Invalidation

```javascript
// Invalidate all event-related cache
await globalCache.invalidatePattern("event_");

// Invalidate specific cache entries
await globalCache.delete(CACHE_KEYS.events);
```

## Error Handling

The cache system automatically handles errors and provides fallback options:

- **Network errors**: Returns stale cache if available
- **Cache errors**: Logs errors and continues with API calls
- **Storage errors**: Falls back to memory cache
- **API errors**: Preserves existing cache data

This ensures your app remains functional even when network or storage issues occur.

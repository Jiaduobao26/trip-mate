import axios from "axios";
import { getAuthToken, removeAuthToken, isTokenExpired } from "../lib/auth";

const base = process.env.REACT_APP_API_BASE || "/api";

const api = axios.create({
  baseURL: base,
});

// Request interceptor to add JWT token to headers
api.interceptors.request.use(
  (config) => {
    const token = getAuthToken();
    console.log('Request interceptor - URL:', config.url);
    console.log('Request interceptor - Token available:', !!token);
    
    if (token && !isTokenExpired(token)) {
      config.headers.Authorization = `Bearer ${token}`;
      console.log('Request interceptor - Added Authorization header');
    } else {
      console.log('Request interceptor - No valid token, skipping Authorization header');
      if (token) {
        console.log('Request interceptor - Token expired');
      }
    }
    console.log('Request interceptor - Headers:', config.headers);
    return config;
  },
  (error) => {
    console.error('Request interceptor error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor to handle token expiration
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    console.log('Response interceptor - Error details:', {
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      headers: error.response?.headers,
      url: error.config?.url,
      method: error.config?.method
    });
    
    if (error.response && error.response.status === 401) {
      // Token is invalid or expired
      removeAuthToken();
      // Redirect to home page for re-authentication
      window.location.href = "/";
    } else if (error.response && error.response.status === 403) {
      console.error('403 Forbidden - User may not have permission or backend authorization issue');
    }
    return Promise.reject(error);
  }
);

export async function getAttractions(payload) {
  const res = await api.post(`${base}/attractions_mock`, payload);
  return res;
}

export async function getTripPlan(payload) {
  // const res = await api.post(`${base}/itinerary`, payload);
  const res = await fetch("/mock/itinerary.json").then((r) => r.json());
  return res;
}

export async function createTrip(payload) {
  try {
    // Debug authentication state before API call
    const token = getAuthToken();
    console.log('createTrip - Auth token available:', !!token);
    console.log('createTrip - Token expired:', token ? isTokenExpired(token) : 'no token');
    if (token) {
      const decoded = token.split('.')[1];
      try {
        const tokenPayload = JSON.parse(atob(decoded.replace(/-/g, '+').replace(/_/g, '/')));
        console.log('createTrip - Token payload:', tokenPayload);
      } catch (e) {
        console.log('createTrip - Could not decode token');
      }
    }
    
    // Transform frontend payload to match the working Postman example exactly
    const backendPayload = {
      destinationCity: payload.destination,
      startDate: `${payload.startDate}T07:00:00+02:00`, // Match Postman format exactly
      endDate: `${payload.endDate}T22:00:00+02:00`,     // Match Postman format exactly
      budgetLimitCents: payload.budget * 100000, // Convert budget level to cents
      travelPace: "PACKED" // Use the same value as Postman example
    };
    
    console.log('createTrip - Simplified payload (matching Postman):', backendPayload);
    
    // Use the correct endpoint from OpenAPI spec with explicit Content-Type
    const res = await api.post('/itineraries', backendPayload, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    console.log('createTrip - Itinerary created successfully:', res.data);
    
    // Automatically fetch recommendations for the newly created itinerary
    const itineraryId = res.data.itineraryId;
    console.log('createTrip - Fetching recommendations for itinerary:', itineraryId);
    
    try {
      // Add a small delay to allow backend to process the itinerary
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const recommendationsRes = await api.get(`/itineraries/${itineraryId}/recommendations`);
      console.log('createTrip - Recommendations fetched successfully:', recommendationsRes.data);
      
      // If no recommendations were generated, try again after a longer delay
      if (!recommendationsRes.data?.items || recommendationsRes.data.items.length === 0) {
        console.log('createTrip - No recommendations found, retrying after 5 seconds...');
        await new Promise(resolve => setTimeout(resolve, 5000));
        
        const retryRes = await api.get(`/itineraries/${itineraryId}/recommendations`);
        console.log('createTrip - Retry recommendations fetch result:', retryRes.data);
      }
    } catch (recommendationsError) {
      console.warn('createTrip - Failed to fetch recommendations, but itinerary was created:', recommendationsError);
      
      // Try one more time after a delay
      try {
        console.log('createTrip - Final retry for recommendations after error...');
        await new Promise(resolve => setTimeout(resolve, 3000));
        const finalRetryRes = await api.get(`/itineraries/${itineraryId}/recommendations`);
        console.log('createTrip - Final retry successful:', finalRetryRes.data);
      } catch (finalError) {
        console.warn('createTrip - All recommendation attempts failed:', finalError);
      }
    }
    
    // Transform backend response to match frontend expectations
    return {
      success: true,
      data: {
        id: res.data.itineraryId,
        destination: res.data.destinationCity,
        createdAt: new Date().toISOString(),
        ...res.data
      }
    };
  } catch (error) {
    console.error('createTrip - Detailed error:', {
      message: error.message,
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      headers: error.response?.headers,
      url: error.config?.url,
      requestHeaders: error.config?.headers,
      requestData: error.config?.data
    });
    throw error; // Re-throw to maintain error handling flow
  }

  // Mock implementation for development
  // return new Promise((resolve) => {
  //   setTimeout(() => {
  //     resolve({
  //       success: true,
  //       data: {
  //         id: "1021",
  //         destination: payload?.destination || "San Francisco",
  //         createdAt: new Date().toISOString(),
  //       },
  //     });
  //   }, 10000);
  // });
}

export async function getTrip({ id }) {
  // Real backend call - JWT automatically added by interceptor
  const res = await api.get(`/trips/${id}`);
  return res.data;

  // Mock implementation for development
  // return Promise.resolve({
  //   success: true,
  //   data: {
  //     destination: "San Francisco",
  //     duration: 8,
  //     interests: ["ChIJmRyMs_mAhYARpViaf6JEWNE"],
  //   },
  // });
}

export async function getTripAttractions({ id }) {
  // Real backend call - JWT automatically added by interceptor
  const res = await api.get(`/trips/${id}/attractions`);
  return res.data;

  // Mock implementation for development
  // const res = await fetch("/mock/attractions.json").then((r) => r.json());
  // return res;
}

export async function getTripProcess({ id }) {
  // Real backend call - JWT automatically added by interceptor
  const res = await api.get(`/trips/${id}/progress`);
  return res.data;

  // Mock implementation for development
  // const trip = {
  //   id,
  //   status: Math.random() > 0.7 ? "ready" : "processing",
  // };
  // const progress = trip.status === "ready" ? 100 : Math.floor(Math.random() * 100);
  // return Promise.resolve({
  //   success: true,
  //   data: {
  //     status: trip.status,
  //     progress,
  //   },
  // });
}

export async function getUserItineraries(page = 0, size = 20) {
  // Real backend call - JWT automatically added by interceptor
  const res = await api.get('/itineraries', {
    params: { page, size }
  });
  return res.data;

  // Fallback to mock data for development
  // return Promise.resolve({
  //   items: [
  //     {
  //       id: "123",
  //       destinationCity: "San Francisco",
  //       startDate: "2024-12-15T10:00:00Z",
  //       endDate: "2024-12-20T18:00:00Z",
  //       travelMode: "DRIVING",
  //       travelPace: "MODERATE",
  //     },
  //     {
  //       id: "456",
  //       destinationCity: "Tokyo",
  //       startDate: "2025-01-10T08:00:00Z",
  //       endDate: "2025-01-17T20:00:00Z",
  //       travelMode: "TRANSIT",
  //       travelPace: "PACKED",
  //     },
  //     {
  //       id: "789",
  //       destinationCity: "Paris",
  //       startDate: "2025-03-05T12:00:00Z",
  //       endDate: "2025-03-12T16:00:00Z",
  //       travelMode: "WALKING",
  //       travelPace: "RELAXED",
  //     },
  //   ],
  //   page: {
  //     page: 0,
  //     size: 20,
  //     totalElements: 3,
  //     totalPages: 1,
  //   },
  // });
}

export async function getItineraryById(itineraryId) {
  try {
    // Real backend call - JWT automatically added by interceptor
    const res = await api.get(`/itineraries/${itineraryId}`);
    return res.data;
  } catch (error) {
    // Fallback to mock data for development
    console.warn('Using mock data for getItineraryById:', error.message);
    return {
      id: itineraryId,
      destinationCity: "San Francisco",
      startDate: "2024-12-15T10:00:00Z",
      endDate: "2024-12-20T18:00:00Z",
      travelMode: "DRIVING",
      travelPace: "MODERATE",
      budgetLimitCents: 200000,
      activityIntensity: "MODERATE",
      numberOfTravelers: 2,
      createdAt: "2024-12-01T00:00:00Z",
      updatedAt: "2024-12-01T00:00:00Z"
    };
  }
}

export async function getItineraryRecommendations(itineraryId, page = 0, size = 20) {
  try {
    // Real backend call - JWT automatically added by interceptor
    const res = await api.get(`/itineraries/${itineraryId}/recommendations`, {
      params: { page, size }
    });
    return res.data;
  } catch (error) {
    // Fallback to mock data for development
    console.warn('Using mock data for getItineraryRecommendations:', error.message);
    return {
      itineraryId,
      items: [
        {
          id: "place-1",
          name: "Golden Gate Bridge",
          address: "Golden Gate Bridge, San Francisco, CA, USA",
          categories: ["LANDMARK", "NATURE"],
          latitude: 37.8199,
          longitude: -122.4783
        },
        {
          id: "place-2", 
          name: "Fisherman's Wharf",
          address: "Pier 39, San Francisco, CA, USA",
          categories: ["FOOD", "SHOPPING"],
          latitude: 37.8080,
          longitude: -122.4177
        },
        {
          id: "place-3",
          name: "Alcatraz Island",
          address: "Alcatraz Island, San Francisco, CA, USA", 
          categories: ["CULTURE", "HISTORY"],
          latitude: 37.8267,
          longitude: -122.4230
        },
        {
          id: "place-4",
          name: "Lombard Street",
          address: "Lombard St, San Francisco, CA, USA",
          categories: ["LANDMARK"],
          latitude: 37.8021,
          longitude: -122.4187
        }
      ],
      page: {
        currentPage: page,
        pageSize: size,
        totalElements: 4,
        totalPages: 1
      }
    };
  }
}

export async function getItineraryImage(itineraryId) {
  try {
    const attractions = await getTripAttractions({ id: itineraryId });
    return attractions?.data?.[0]?.imageUrl || null;
  } catch (error) {
    console.warn(`Failed to fetch image for itinerary ${itineraryId}:`, error);
    return null;
  }
}

export async function getItineraryFirstPlaceImage(itineraryId) {
  try {
    // Get the first recommendation from the itinerary
    const recommendations = await getItineraryRecommendations(itineraryId, 0, 1);
    const firstPlace = recommendations?.items?.[0];
    
    if (!firstPlace) {
      return null;
    }

    // Return the place data for Google Places photo fetching
    return {
      name: firstPlace.name,
      address: firstPlace.address,
      location: firstPlace.location
    };
  } catch (error) {
    console.warn(`Failed to fetch first place for itinerary ${itineraryId}:`, error);
    return null;
  }
}

export async function addInterest(itineraryId, placeId, pinned = false) {
  try {
    const res = await api.post(`/itineraries/${itineraryId}/interests`, {
      placeId,
      pinned
    });
    return res.data;
  } catch (error) {
    console.error('Failed to add interest:', error);
    throw error;
  }
}

export async function planItinerary(itineraryId, planRequest = {}) {
  try {
    const res = await api.post(`/itineraries/${itineraryId}/plan`, planRequest);
    return res.data;
  } catch (error) {
    console.error('Failed to plan itinerary:', error);
    throw error;
  }
}

export async function updateInterest(itineraryId, placeId, pinned) {
  try {
    // Debug token
    const token = getAuthToken();
    console.log('Auth token available:', !!token);
    console.log('Token expired:', token ? isTokenExpired(token) : 'no token');
    
    console.log('API call updateInterest with:', { itineraryId, placeId, pinned });
    
    const res = await api.post(`/itineraries/${itineraryId}/interests`, {
      placeId,
      pinned
    });
    return res.data;
  } catch (error) {
    console.error('API Error details:', {
      message: error.message,
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      headers: error.response?.headers,
      config: {
        url: error.config?.url,
        method: error.config?.method,
        headers: error.config?.headers
      }
    });
    throw error;
  }
}

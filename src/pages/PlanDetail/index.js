import { useRef, useState, useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";

import { Box, Typography, Button } from "@mui/material";
import PageContainer from "../../layouts/PageContainer";
import AttractionsList from "../../components/attraction/AttractionsList";
import { MapCanvas, MapPlacePopup, PlaceMarker } from "../../components/maps";
import useMapMarkers from "../../hooks/useMapMarkers";
import {
  getTripProcess,
  getTripAttractions,
  getTrip,
  getTripPlan,
  getItineraryById,
  getItineraryRecommendations,
  updateInterest,
  planItinerary,
} from "../../api";
import { dedupPlaces } from "../../utils/map";
import { markerIcon, blueMarkerIcon, redMarkerIcon } from "../../assets";
import ItineraryTimeline from "../../components/ItineraryTimeline";

const DEFAULT_CENTER = { lat: 37.7749, lng: -122.4194 };

export default function PlanDetail() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const mapRef = useRef(null);
  const [destination, setDestination] = useState("");
  const [attractions, setAttractions] = useState([]);
  const [interests, setInterests] = useState([]);
  const [selectedAttraction, setSelectedAttraction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState();
  const [displayPlan, setDisplayPlan] = useState(false);
  const [err, setErr] = useState(null);
  const [mapCenter, setMapCenter] = useState(DEFAULT_CENTER);

  const {
    markers,
    selected,
    setSelected,
    addFromPlace,
    clearMarkers,
    fitToPlaces,
    zoomMapToPlace,
  } = useMapMarkers(mapRef);

  const onMapLoad = (map) => (mapRef.current = map);

  // Function to calculate center from attractions
  const calculateMapCenter = (attractions) => {
    if (!attractions || attractions.length === 0) {
      return DEFAULT_CENTER;
    }

    // Filter out attractions without valid coordinates
    const validAttractions = attractions.filter(
      a => a.location?.lat && a.location?.lng && 
           !isNaN(a.location.lat) && !isNaN(a.location.lng)
    );

    if (validAttractions.length === 0) {
      return DEFAULT_CENTER;
    }

    // Calculate the average center point
    const centerLat = validAttractions.reduce((sum, a) => sum + a.location.lat, 0) / validAttractions.length;
    const centerLng = validAttractions.reduce((sum, a) => sum + a.location.lng, 0) / validAttractions.length;

    return { lat: centerLat, lng: centerLng };
  };

  useEffect(() => {
    if (!id) return;
    const ac = new AbortController();
    const { signal } = ac;

    async function run() {
      try {
        setLoading(true);
        setErr(null);
        setAttractions([]);
        clearMarkers();

        // Fetch itinerary details and recommendations from backend
        const [itineraryData, recommendationsData] = await Promise.all([
          getItineraryById(id),
          getItineraryRecommendations(id, 0, 50) // Get more recommendations
        ]);

        // Set basic trip info
        setDestination(itineraryData?.destinationCity ?? null);
        if (itineraryData?.destinationCity) {
          searchParams.set("destination", itineraryData.destinationCity);
          setSearchParams(searchParams);
        }

        // Transform recommendations to match the expected attractions format
        const recommendations = recommendationsData?.items || [];
        
        const transformedAttractions = recommendations.map((place, index) => ({
          ...place,
          marker_id: index + 1,
          place_id: place.id,
          // Extract lat/lng from the backend's location object
          latitude: place.location?.lat || 37.7749, // Fallback to SF coordinates
          longitude: place.location?.lng || -122.4194,
          location: {
            lat: place.location?.lat || 37.7749,
            lng: place.location?.lng || -122.4194
          },
          // Map backend fields to expected format
          name: place.name,
          address: place.address,
          categories: place.categories || [],
          // Store the itineraryPlaceRecordId for API calls - this is what the API expects as itineraryPlaceId
          itineraryPlaceId: place.itineraryPlaceRecordId,
          // Track pinned status (default to false as per your note)
          pinned: place.pinned || false,
        }));

        setAttractions(transformedAttractions);

        // Initialize interests based on pinned places
        const pinnedPlaceIds = transformedAttractions
          .filter(place => place.pinned)
          .map(place => place.place_id);
        setInterests(pinnedPlaceIds);

        // Calculate and set map center based on actual location data
        const newCenter = calculateMapCenter(transformedAttractions);
        setMapCenter(newCenter);

        // Add markers to map
        transformedAttractions.forEach((p, i) => {
          // Ensure the data structure matches what useMapMarkers expects
          const placeWithGeometry = {
            ...p,
            geometry: { 
              location: {
                lat: p.latitude || 37.7749,
                lng: p.longitude || -122.4194
              }
            }
          };
          addFromPlace(placeWithGeometry, i);
        });
        
        // fitToPlaces expects places with .location property
        const placesForFitting = transformedAttractions.map(p => ({
          ...p,
          location: {
            lat: p.latitude || 37.7749,
            lng: p.longitude || -122.4194
          }
        }));
        fitToPlaces(placesForFitting);

      } catch (e) {
        // Aborted requests should not be shown as error messages
        if (e.name !== "AbortError") setErr(e);
      } finally {
        setLoading(false);
      }
    }

    run();

    // Cleanup: cancel the request
    return () => {
      ac.abort();
    };
  }, [
    id,
    clearMarkers,
    addFromPlace,
    fitToPlaces,
    setSearchParams,
    searchParams,
  ]);

  const attractionClickHandler = (a) => {
    setSelectedAttraction(a);
    zoomMapToPlace(a);
  };
  const attractionSelectedHandler = async (attraction) => {
    // Check current state from both interests array and attraction's pinned property
    const isCurrentlyInInterests = interests.includes(attraction.place_id);
    const isCurrentlyPinned = attraction.pinned || false;
    
    // Use the most reliable source of truth - check both states for consistency
    const currentlySelected = isCurrentlyInInterests || isCurrentlyPinned;
    const newPinnedStatus = !currentlySelected; // Toggle the current state

    console.log('Toggle operation:', {
      place: attraction.name,
      isCurrentlyInInterests,
      isCurrentlyPinned,
      currentlySelected,
      newPinnedStatus
    });

    // Store original state for potential revert
    const originalInterests = [...interests];
    const originalAttractions = attractions.map(attr => ({ ...attr }));

    // Update frontend state IMMEDIATELY for instant visual feedback
    let updatedInterests;
    if (newPinnedStatus) {
      // Add to interests (pin the place)
      updatedInterests = [...interests, attraction.place_id];
    } else {
      // Remove from interests (unpin the place)
      updatedInterests = interests.filter(id => id !== attraction.place_id);
    }
    
    setInterests(updatedInterests);

    // Update the attraction's pinned status in the local state for immediate feedback
    setAttractions(prevAttractions =>
      prevAttractions.map(attr =>
        attr.place_id === attraction.place_id
          ? { ...attr, pinned: newPinnedStatus }
          : attr
      )
    );

    // Then make the API call in the background
    try {
      console.log('Calling updateInterest with:', {
        itineraryId: id, // Pass the itinerary ID from URL params
        placeId: attraction.place_id, // Pass the place ID (not itineraryPlaceId)
        pinned: newPinnedStatus
      });
      await updateInterest(id, attraction.place_id, newPinnedStatus);
      console.log('API call successful');
    } catch (error) {
      console.error('Failed to update interest:', error);
      
      // If API call fails, revert the frontend state to what it was before
      setInterests(originalInterests);
      
      // Revert the attraction's pinned status to original state
      setAttractions(originalAttractions);
      
      // TODO: Show user-friendly error message
      alert('Failed to update interest. Please try again.');
    }
  };

  const togglePlanDisplay = async () => {
    if (!displayPlan) {
      try {
        setLoading(true);
        
        // Build the plan request based on current interests
        // According to OpenAPI spec, if interestPlaceIds is omitted, it uses all current interests
        const planRequest = {
          // Optional: include specific place IDs if needed
          // interestPlaceIds: interests,
          
          // Optional: override dates if needed
          // startDate: "2025-10-01T15:00:00+08:00",
          // endDate: "2025-10-05T20:00:00+08:00",
          
          // Optional planning preferences
          travelMode: "DRIVING", // Default, could be made configurable
          dailyStart: "09:00",
          dailyEnd: "20:00",
          avoidCrowds: false,
          minimizeTransfers: false,
          balanceCategories: true
        };
        
        console.log('Calling planItinerary with:', { itineraryId: id, planRequest });
        const planData = await planItinerary(id, planRequest);
        setPlan(planData);
        console.log('Plan generated successfully:', planData);
      } catch (error) {
        console.error('Failed to generate plan:', error);
        setErr(error);
        // Don't switch to plan view if the API call failed
        return;
      } finally {
        setLoading(false);
      }
    }
    setDisplayPlan((prev) => !prev);
  };

  return (
    <PageContainer maxWidth={false}>
      <Box
        sx={{ display: "flex", overflow: "hidden" }}
        height={{ xs: "calc(100vh - 56px)", sm: "calc(100vh - 64px)" }}
      >
        <Box sx={{ display: "flex", flexDirection: "column", flex: 1, px: 4 }}>
          <Box
            sx={{
              flexShrink: 0,
              display: "flex",
              mb: 2,
              alignItems: "center",
              borderBottom: "1px solid #333",
            }}
          >
            <Typography variant="h6" fontWeight="bold">
              Recommendations({attractions.length})
            </Typography>
            <Typography sx={{ ml: 4 }} variant="h6" fontWeight="bold">
              Places to visit ({interests.length})
            </Typography>
            <Button
              size="small"
              sx={{ marginLeft: "auto", mb: 1 }}
              variant="outlined"
              onClick={togglePlanDisplay}
              disabled={loading}
            >
              {displayPlan ? "Back" : "Generate Plan"}
            </Button>
          </Box>
          <Box
            sx={{
              pb: 10,
              flex: 1,
              overflow: "scroll",
              "&::-webkit-scrollbar": {
                display: "none", // Chrome / Safari
              },
            }}
          >
            {err && (
              <Box sx={{ mb: 2, p: 2, bgcolor: "error.light", borderRadius: 1 }}>
                <Typography color="error" variant="body2">
                  Error: {err.message || 'Failed to load data'}
                </Typography>
              </Box>
            )}
            {!displayPlan && (
              <AttractionsList
                attractions={attractions}
                selected={interests}
                loading={loading}
                onClick={attractionClickHandler}
                onSelected={attractionSelectedHandler}
              />
            )}
            {displayPlan && plan && <ItineraryTimeline response={plan} destination={destination} />}
            {displayPlan && !plan && loading && (
              <Box sx={{ p: 4, textAlign: 'center' }}>
                <Typography>Generating your personalized itinerary...</Typography>
              </Box>
            )}
          </Box>
        </Box>

        <Box
          style={{
            width: "60%",
            transition: "width 280ms ease-in-out",
            flexShrink: 0,
          }}
        >
          <MapCanvas
            center={mapCenter}
            onLoad={onMapLoad}
            height={{ xs: "calc(100vh - 56px)", sm: "calc(100vh - 64px)" }}
          >
            {markers.map((m) => (
              <PlaceMarker
                key={m.id}
                onSelect={() => setSelected(m.place)}
                position={m.position}
                place={m.place}
                iconUrl={
                  interests.includes(m?.place?.place_id)
                    ? redMarkerIcon
                    : m.place?.marker_id === selectedAttraction?.marker_id
                    ? blueMarkerIcon
                    : markerIcon
                }
                size={32}
                labelText={m.place?.marker_id}
                isSelectedAttraction={
                  m.place?.marker_id === selectedAttraction?.marker_id
                }
              />
            ))}

            {selected && (
              <MapPlacePopup
                selected={selected}
                onClose={() => setSelected(null)}
              />
            )}
          </MapCanvas>
        </Box>
      </Box>
    </PageContainer>
  );
}

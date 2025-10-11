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
          location: {
            lat: place.latitude || 37.7749, // Fallback to SF coordinates
            lng: place.longitude || -122.4194
          },
          // Map backend fields to expected format
          name: place.name,
          address: place.address,
          categories: place.categories || [],
        }));

        setAttractions(transformedAttractions);

        // Add markers to map
        transformedAttractions.forEach((p, i) =>
          addFromPlace({ ...p, geometry: { location: p.location } }, i)
        );
        fitToPlaces(transformedAttractions);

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
  const attractionSelectedHandler = ({ place_id }) => {
    let copy = interests.slice();
    if (copy.includes(place_id)) {
      copy = copy.filter((id) => id !== place_id);
    } else {
      copy.push(place_id);
    }
    setInterests(copy);
  };

  const togglePlanDisplay = async () => {
    if (!displayPlan) {
      setPlan(await getTripPlan(/* TODO: Request payload goes here */));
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
              {displayPlan ? "Back" : "Generate Itinerary"}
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
            {!displayPlan && (
              <AttractionsList
                attractions={attractions}
                selected={interests}
                loading={loading}
                onClick={attractionClickHandler}
                onSelected={attractionSelectedHandler}
              />
            )}
            {displayPlan && <ItineraryTimeline response={plan} />}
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
            center={DEFAULT_CENTER}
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

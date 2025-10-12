import { Grid, Box, Typography, CircularProgress } from "@mui/material";
import PlanCardWithPhoto from "./PlanCardWithPhoto";

export default function PlansList({ itineraries, loading, error }) {
  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
        <Typography color="error" variant="body1">
          Failed to load itineraries. Please try again.
        </Typography>
      </Box>
    );
  }

  if (!itineraries || itineraries.length === 0) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
        <Typography variant="body1" color="text.secondary">
          No itineraries found. Create your first trip plan!
        </Typography>
      </Box>
    );
  }

  return (
    <Grid container spacing={3}>
      {itineraries.map((itinerary) => (
        <Grid 
          item 
          xs={12}      // 1 card per row on extra small screens (mobile portrait)
          sm={6}       // 2 cards per row on small screens (mobile landscape/small tablet)
          md={6}       // 2 cards per row on medium screens (tablet portrait)
          lg={3}       // 4 cards per row on large screens (desktop)
          xl={3}       // 4 cards per row on extra large screens (large desktop)
          key={itinerary.id}
        >
          <PlanCardWithPhoto itinerary={itinerary} />
        </Grid>
      ))}
    </Grid>
  );
}
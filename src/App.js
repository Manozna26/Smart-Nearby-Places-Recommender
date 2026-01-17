import React, { useEffect, useMemo, useState } from "react";
import { GoogleMap, Marker, useLoadScript } from "@react-google-maps/api";
import "./App.css";

const libraries = ["places"];

const moods = [
  { label: "Work ☕", type: "cafe" },
  { label: "Date 🍽️", type: "restaurant" },
  { label: "Quick Bite 🍔", type: "meal_takeaway" },
  { label: "Budget 🪙", type: "supermarket" },
];

export default function App() {
  const { isLoaded } = useLoadScript({
    googleMapsApiKey: process.env.REACT_APP_GOOGLE_MAPS_API_KEY,
    libraries,
  });

  const [userLoc, setUserLoc] = useState(null);
  const [mood, setMood] = useState(moods[0]);
  const [places, setPlaces] = useState([]);
  const [sortBy, setSortBy] = useState("distance");

  const center = useMemo(() => userLoc || { lat: 17.385, lng: 78.4867 }, [userLoc]); // fallback: Hyderabad

  useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLoc({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        setUserLoc({ lat: 17.385, lng: 78.4867 });
      }
    );
  }, []);

  const fetchPlaces = () => {
    if (!window.google || !userLoc) return;

    const service = new window.google.maps.places.PlacesService(
      document.createElement("div")
    );

    const request = {
      location: userLoc,
      radius: 3000,
      type: mood.type,
    };

    service.nearbySearch(request, (results, status) => {
      if (status === window.google.maps.places.PlacesServiceStatus.OK) {
        const formatted = results.map((p) => ({
          id: p.place_id,
          name: p.name,
          rating: p.rating || 0,
          openNow: p.opening_hours?.open_now ?? false,
          lat: p.geometry.location.lat(),
          lng: p.geometry.location.lng(),
          address: p.vicinity || "Address not available",
        }));

        setPlaces(formatted);
      }
    });
  };

  const getDistanceKm = (lat1, lon1, lat2, lon2) => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  };

  const sortedPlaces = useMemo(() => {
    if (!userLoc) return places;

    const withDistance = places.map((p) => ({
      ...p,
      distance: getDistanceKm(userLoc.lat, userLoc.lng, p.lat, p.lng),
    }));

    if (sortBy === "rating") {
      return withDistance.sort((a, b) => b.rating - a.rating);
    }
    return withDistance.sort((a, b) => a.distance - b.distance);
  }, [places, sortBy, userLoc]);

  if (!isLoaded) return <h2 style={{ textAlign: "center" }}>Loading Maps...</h2>;

  return (
    <div className="container">
      <h1>📍 Smart Nearby Places Recommender</h1>

      <div className="controls">
        <select value={mood.label} onChange={(e) => setMood(moods.find(m => m.label === e.target.value))}>
          {moods.map((m) => (
            <option key={m.label} value={m.label}>
              {m.label}
            </option>
          ))}
        </select>

        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="distance">Sort by Distance</option>
          <option value="rating">Sort by Rating</option>
        </select>

        <button onClick={fetchPlaces}>Find Places</button>
      </div>

      <div className="layout">
        <div className="map">
          <GoogleMap zoom={14} center={center} mapContainerStyle={{ width: "100%", height: "100%" }}>
            {userLoc && <Marker position={userLoc} label="You" />}
            {sortedPlaces.map((p) => (
              <Marker key={p.id} position={{ lat: p.lat, lng: p.lng }} />
            ))}
          </GoogleMap>
        </div>

        <div className="list">
          {sortedPlaces.length === 0 ? (
            <p className="hint">Choose mood → click "Find Places"</p>
          ) : (
            sortedPlaces.map((p) => (
              <div key={p.id} className="card">
                <h3>{p.name}</h3>
                <p>⭐ Rating: {p.rating}</p>
                <p>📍 {p.address}</p>
                <p>🛣️ Distance: {p.distance.toFixed(2)} km</p>
                <p className={p.openNow ? "open" : "closed"}>
                  {p.openNow ? "Open Now" : "Closed"}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

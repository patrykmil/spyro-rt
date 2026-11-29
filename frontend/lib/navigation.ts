type Place = { latitude: number; longitude: number };

const coordinates = (place: Place) => `${place.latitude},${place.longitude}`;

export function googleMapsUrl(place: Place): string {
  const params = new URLSearchParams({
    api: "1",
    destination: coordinates(place),
  });
  return `https://www.google.com/maps/dir/?${params}`;
}

export function wazeUrl(place: Place): string {
  const params = new URLSearchParams({
    ll: coordinates(place),
    navigate: "yes",
  });
  return `https://www.waze.com/ul?${params}`;
}

export function appleMapsUrl(place: Place): string {
  const params = new URLSearchParams({ daddr: coordinates(place) });
  return `https://maps.apple.com/?${params}`;
}

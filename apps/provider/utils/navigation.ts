// Ways a caregiver can navigate to a job's address. The customer's pinned
// location is preferred because it's exact; the typed address is the fallback
// for requests where no pin was saved (permission denied, or not used).

type Destination = {
  address: string;
  location?: { latitude: number; longitude: number } | null;
};

export function googleMapsDirectionsUrl({ address, location }: Destination): string {
  const destination = location
    ? `${location.latitude},${location.longitude}`
    : encodeURIComponent(address);
  return `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
}

// Uber's documented drop-off deep link (developer.uber.com/docs/deep-linking).
// Opens the Uber app if installed, otherwise the Uber website.
export function uberDropoffUrl({ address, location }: Destination): string {
  const params = [
    "action=setPickup",
    "pickup=my_location",
    `dropoff[formatted_address]=${encodeURIComponent(address)}`,
  ];
  if (location) {
    params.push(`dropoff[latitude]=${location.latitude}`, `dropoff[longitude]=${location.longitude}`);
  }
  return `https://m.uber.com/ul/?${params.join("&")}`;
}

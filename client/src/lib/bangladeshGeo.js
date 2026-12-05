/**
 * Nationwide Bangladesh geographic reference data:
 * - Country bounds & center
 * - All 8 Divisions
 * - All 64 Districts with approximate administrative centroids
 */

export const BANGLADESH_CENTER = { lat: 23.685, lng: 90.3563 };
export const BANGLADESH_ZOOM = 7;
export const MIN_ZOOM = 6;
export const MAX_ZOOM = 18;

export const BANGLADESH_BOUNDS = {
  south: 20.55,
  north: 26.7,
  west: 88.0,
  east: 92.75,
};

export const BANGLADESH_DIVISIONS = [
  { key: 'dhaka', name: 'Dhaka', lat: 23.8103, lng: 90.4125, zoom: 10 },
  { key: 'chattogram', name: 'Chattogram', lat: 22.3569, lng: 91.7832, zoom: 10 },
  { key: 'rajshahi', name: 'Rajshahi', lat: 24.3745, lng: 88.6042, zoom: 10 },
  { key: 'khulna', name: 'Khulna', lat: 22.8456, lng: 89.5403, zoom: 10 },
  { key: 'barishal', name: 'Barishal', lat: 22.701, lng: 90.3535, zoom: 10 },
  { key: 'sylhet', name: 'Sylhet', lat: 24.8949, lng: 91.8687, zoom: 10 },
  { key: 'rangpur', name: 'Rangpur', lat: 25.7439, lng: 89.2752, zoom: 10 },
  { key: 'mymensingh', name: 'Mymensingh', lat: 24.7471, lng: 90.4203, zoom: 10 },
];

export const BANGLADESH_DISTRICTS = [
  // Dhaka Division (13)
  { key: 'dhaka', name: 'Dhaka', division: 'Dhaka', lat: 23.8103, lng: 90.4125 },
  { key: 'faridpur', name: 'Faridpur', division: 'Dhaka', lat: 23.607, lng: 89.8429 },
  { key: 'gazipur', name: 'Gazipur', division: 'Dhaka', lat: 23.9999, lng: 90.4203 },
  { key: 'gopalganj', name: 'Gopalganj', division: 'Dhaka', lat: 23.005, lng: 89.8266 },
  { key: 'kishoreganj', name: 'Kishoreganj', division: 'Dhaka', lat: 24.4449, lng: 90.7766 },
  { key: 'madaripur', name: 'Madaripur', division: 'Dhaka', lat: 23.1641, lng: 90.1897 },
  { key: 'manikganj', name: 'Manikganj', division: 'Dhaka', lat: 23.8617, lng: 90.0003 },
  { key: 'munshiganj', name: 'Munshiganj', division: 'Dhaka', lat: 23.5422, lng: 90.5305 },
  { key: 'narayanganj', name: 'Narayanganj', division: 'Dhaka', lat: 23.6238, lng: 90.5 },
  { key: 'narsingdi', name: 'Narsingdi', division: 'Dhaka', lat: 23.9322, lng: 90.7154 },
  { key: 'rajbari', name: 'Rajbari', division: 'Dhaka', lat: 23.7574, lng: 89.6445 },
  { key: 'shariatpur', name: 'Shariatpur', division: 'Dhaka', lat: 23.2423, lng: 90.4348 },
  { key: 'tangail', name: 'Tangail', division: 'Dhaka', lat: 24.2513, lng: 89.9167 },
  // Chattogram Division (11)
  { key: 'bandarban', name: 'Bandarban', division: 'Chattogram', lat: 22.1953, lng: 92.2184 },
  { key: 'brahmanbaria', name: 'Brahmanbaria', division: 'Chattogram', lat: 23.9571, lng: 91.1119 },
  { key: 'chandpur', name: 'Chandpur', division: 'Chattogram', lat: 23.2333, lng: 90.6713 },
  { key: 'chattogram', name: 'Chattogram', division: 'Chattogram', lat: 22.3569, lng: 91.7832 },
  { key: 'comilla', name: 'Cumilla', division: 'Chattogram', lat: 23.4607, lng: 91.1809 },
  { key: 'coxs-bazar', name: "Cox's Bazar", division: 'Chattogram', lat: 21.4272, lng: 92.0058 },
  { key: 'feni', name: 'Feni', division: 'Chattogram', lat: 23.0159, lng: 91.3976 },
  { key: 'khagrachhari', name: 'Khagrachhari', division: 'Chattogram', lat: 23.1193, lng: 91.9847 },
  { key: 'lakshmipur', name: 'Lakshmipur', division: 'Chattogram', lat: 22.9447, lng: 90.8282 },
  { key: 'noakhali', name: 'Noakhali', division: 'Chattogram', lat: 22.8696, lng: 91.0994 },
  { key: 'rangamati', name: 'Rangamati', division: 'Chattogram', lat: 22.6533, lng: 92.1789 },
  // Rajshahi Division (8)
  { key: 'bogura', name: 'Bogura', division: 'Rajshahi', lat: 24.8465, lng: 89.3776 },
  { key: 'chapainawabganj', name: 'Chapainawabganj', division: 'Rajshahi', lat: 24.5965, lng: 88.2775 },
  { key: 'joypurhat', name: 'Joypurhat', division: 'Rajshahi', lat: 25.0968, lng: 89.0227 },
  { key: 'naogaon', name: 'Naogaon', division: 'Rajshahi', lat: 24.7936, lng: 88.9318 },
  { key: 'natore', name: 'Natore', division: 'Rajshahi', lat: 24.4206, lng: 89.0003 },
  { key: 'pabna', name: 'Pabna', division: 'Rajshahi', lat: 24.0064, lng: 89.2372 },
  { key: 'rajshahi', name: 'Rajshahi', division: 'Rajshahi', lat: 24.3745, lng: 88.6042 },
  { key: 'sirajganj', name: 'Sirajganj', division: 'Rajshahi', lat: 24.4534, lng: 89.7007 },
  // Khulna Division (10)
  { key: 'bagerhat', name: 'Bagerhat', division: 'Khulna', lat: 22.6516, lng: 89.7859 },
  { key: 'chuadanga', name: 'Chuadanga', division: 'Khulna', lat: 23.6402, lng: 88.8418 },
  { key: 'jashore', name: 'Jashore', division: 'Khulna', lat: 23.1664, lng: 89.2081 },
  { key: 'jhenaidah', name: 'Jhenaidah', division: 'Khulna', lat: 23.5448, lng: 89.1539 },
  { key: 'khulna', name: 'Khulna', division: 'Khulna', lat: 22.8456, lng: 89.5403 },
  { key: 'kushtia', name: 'Kushtia', division: 'Khulna', lat: 23.9013, lng: 89.1205 },
  { key: 'magura', name: 'Magura', division: 'Khulna', lat: 23.4873, lng: 89.4199 },
  { key: 'meherpur', name: 'Meherpur', division: 'Khulna', lat: 23.7622, lng: 88.6318 },
  { key: 'narail', name: 'Narail', division: 'Khulna', lat: 23.1725, lng: 89.5127 },
  { key: 'satkhira', name: 'Satkhira', division: 'Khulna', lat: 22.7185, lng: 89.0705 },
  // Barishal Division (6)
  { key: 'barguna', name: 'Barguna', division: 'Barishal', lat: 22.1591, lng: 90.1256 },
  { key: 'barishal', name: 'Barishal', division: 'Barishal', lat: 22.701, lng: 90.3535 },
  { key: 'bhola', name: 'Bhola', division: 'Barishal', lat: 22.6859, lng: 90.6482 },
  { key: 'jhalokati', name: 'Jhalokati', division: 'Barishal', lat: 22.6406, lng: 90.1987 },
  { key: 'patuakhali', name: 'Patuakhali', division: 'Barishal', lat: 22.3596, lng: 90.3299 },
  { key: 'pirojpur', name: 'Pirojpur', division: 'Barishal', lat: 22.5841, lng: 89.972 },
  // Sylhet Division (4)
  { key: 'habiganj', name: 'Habiganj', division: 'Sylhet', lat: 24.3749, lng: 91.4155 },
  { key: 'moulvibazar', name: 'Moulvibazar', division: 'Sylhet', lat: 24.4829, lng: 91.7774 },
  { key: 'sunamganj', name: 'Sunamganj', division: 'Sylhet', lat: 25.0658, lng: 91.395 },
  { key: 'sylhet', name: 'Sylhet', division: 'Sylhet', lat: 24.8949, lng: 91.8687 },
  // Rangpur Division (8)
  { key: 'dinajpur', name: 'Dinajpur', division: 'Rangpur', lat: 25.6217, lng: 88.6355 },
  { key: 'gaibandha', name: 'Gaibandha', division: 'Rangpur', lat: 25.3288, lng: 89.5281 },
  { key: 'kurigram', name: 'Kurigram', division: 'Rangpur', lat: 25.8054, lng: 89.6362 },
  { key: 'lalmonirhat', name: 'Lalmonirhat', division: 'Rangpur', lat: 25.9923, lng: 89.2847 },
  { key: 'nilphamari', name: 'Nilphamari', division: 'Rangpur', lat: 25.9318, lng: 88.856 },
  { key: 'panchagarh', name: 'Panchagarh', division: 'Rangpur', lat: 26.3411, lng: 88.5542 },
  { key: 'rangpur', name: 'Rangpur', division: 'Rangpur', lat: 25.7439, lng: 89.2752 },
  { key: 'thakurgaon', name: 'Thakurgaon', division: 'Rangpur', lat: 26.0337, lng: 88.4617 },
  // Mymensingh Division (4)
  { key: 'jamalpur', name: 'Jamalpur', division: 'Mymensingh', lat: 24.9375, lng: 89.9378 },
  { key: 'mymensingh', name: 'Mymensingh', division: 'Mymensingh', lat: 24.7471, lng: 90.4203 },
  { key: 'netrokona', name: 'Netrokona', division: 'Mymensingh', lat: 24.8709, lng: 90.7279 },
  { key: 'sherpur', name: 'Sherpur', division: 'Mymensingh', lat: 25.0205, lng: 90.0153 },
];

export function findBangladeshPlace(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return null;
  return (
    BANGLADESH_DISTRICTS.find((d) => d.name.toLowerCase() === q || d.key === q) ??
    BANGLADESH_DIVISIONS.find((d) => d.name.toLowerCase() === q || d.key === q) ??
    BANGLADESH_DISTRICTS.find((d) => d.name.toLowerCase().includes(q)) ??
    null
  );
}

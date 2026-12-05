// Optional: use on your EXISTING Leaflet markers to get severity-colored ripple pins.
//   import L from "leaflet";
//   <Marker icon={severityIcon(L, report.severity)} ... />
export function severityIcon(L, level) {
  return L.divIcon({
    className: "",
    html: `<span class="fr-pin" style="--c:var(--sev-${level})"><i class="fr-pin-ripple"></i><i class="fr-pin-dot"></i></span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

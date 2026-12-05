import { useEffect, useMemo, useRef } from 'react';
import { Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import { buildMarkerSvg } from '../lib/markerSvg.js';
import { DEPTH_META, formatAge, reportLabel } from '../lib/depth.js';

const SIZE = 38;

/**
 * One report on the map. Keyboard focusable (Tab, then Enter), announced with a full text label,
 * and shows an animated pulse halo on active knee/waist reports.
 */
export default function ReportMarker({ report, selected, onSelect }) {
  const markerRef = useRef(null);
  const label = reportLabel(report);
  const depthMeta = DEPTH_META[report.depth_category] ?? DEPTH_META.unknown;
  const isSevereActive =
    report.status === 'active' && (report.depth_category === 'knee' || report.depth_category === 'waist');

  const icon = useMemo(() => {
    const svg = buildMarkerSvg({
      depth: report.depth_category,
      demo: report.is_demo,
      selected,
      dim: report.status !== 'active',
      size: SIZE,
    });
    const halo = isSevereActive
      ? `<span class="fr-marker-halo" style="--halo-color: ${depthMeta.color}" aria-hidden="true"></span>`
      : '';
    const ring = selected ? `<span class="fr-marker-selected-ring" aria-hidden="true"></span>` : '';

    return L.divIcon({
      html: `<span class="fr-marker-wrap">${halo}${ring}${svg}</span>`,
      className: 'floodroute-marker',
      iconSize: [SIZE, SIZE],
      iconAnchor: [SIZE / 2, SIZE / 2],
    });
  }, [report.depth_category, report.is_demo, report.status, selected, isSevereActive, depthMeta.color]);

  useEffect(() => {
    markerRef.current?.getElement()?.setAttribute('aria-label', label);
  }, [label, icon]);

  return (
    <Marker
      ref={markerRef}
      position={[report.latitude, report.longitude]}
      icon={icon}
      title={label}
      keyboard
      zIndexOffset={selected ? 1000 : isSevereActive ? 400 : 0}
      eventHandlers={{ click: () => onSelect(report.id) }}
    >
      <Tooltip direction="top" offset={[0, -16]} opacity={0.96}>
        <div className="text-xs">
          <p className="font-bold text-ink">{depthMeta.label}</p>
          <p className="text-ink/75">
            {formatAge(report.age_minutes)} · {report.status}
          </p>
        </div>
      </Tooltip>
    </Marker>
  );
}

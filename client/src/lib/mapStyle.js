/**
 * Dark Premium Geospatial MapLibre style for Bangladesh using OpenFreeMap (OpenMapTiles schema)
 * + AWS Open Data Mapzen Terrarium 3D DEM.
 */

const DEFAULT_TILEJSON_URL =
  import.meta.env?.VITE_MAPLIBRE_TILEJSON_URL || 'https://tiles.openfreemap.org/planet';

const DEFAULT_TERRAIN_URL =
  import.meta.env?.VITE_TERRAIN_TILE_URL ||
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

export function buildBangladesh3DStyle({ enableTerrain = true } = {}) {
  const sources = {
    openmaptiles: {
      type: 'vector',
      url: DEFAULT_TILEJSON_URL,
    },
  };

  if (enableTerrain) {
    sources.terrainDem = {
      type: 'raster-dem',
      tiles: [DEFAULT_TERRAIN_URL],
      tileSize: 256,
      encoding: 'terrarium',
      maxzoom: 15,
    };
  }

  const style = {
    version: 8,
    name: 'FloodRoute Bangladesh 3D Command',
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources,
    layers: [
      {
        id: 'background',
        type: 'background',
        paint: { 'background-color': '#060e1c' },
      },
      {
        id: 'landcover-natural',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'landcover',
        minzoom: 6,
        paint: {
          'fill-color': [
            'match',
            ['get', 'class'],
            'wood',
            '#091c22',
            'grass',
            '#0a1d24',
            'wetland',
            '#0a2230',
            '#081424',
          ],
          'fill-opacity': 0.75,
        },
      },
      {
        id: 'landuse-urban',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'landuse',
        minzoom: 8,
        paint: {
          'fill-color': [
            'match',
            ['get', 'class'],
            'hospital',
            '#1b1526',
            'school',
            '#131d33',
            'commercial',
            '#0d1c33',
            'industrial',
            '#10192b',
            '#0a1628',
          ],
          'fill-opacity': 0.75,
        },
      },
      {
        id: 'parks-green',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'park',
        minzoom: 10,
        paint: {
          'fill-color': '#0b2926',
          'fill-opacity': 0.75,
        },
      },
      {
        id: 'aeroway-runways',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'aeroway',
        minzoom: 10,
        paint: {
          'fill-color': '#182b47',
          'fill-opacity': 0.8,
        },
      },
      {
        id: 'water-polygons',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'water',
        paint: {
          'fill-color': '#0a2747',
        },
      },
      {
        id: 'waterways-rivers',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'waterway',
        minzoom: 5,
        paint: {
          'line-color': '#155e8a',
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.8, 10, 1.8, 14, 3.5, 17, 6],
          'line-opacity': 0.9,
        },
      },
      {
        id: 'roads-minor',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        minzoom: 12,
        filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'track', 'path']]],
        paint: {
          'line-color': '#1f3557',
          'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.8, 15, 2.2, 17, 4.2],
        },
      },
      {
        id: 'roads-secondary',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        minzoom: 9,
        filter: ['in', ['get', 'class'], ['literal', ['secondary', 'tertiary']]],
        paint: {
          'line-color': '#2c4c78',
          'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.0, 13, 2.6, 16, 5.2],
        },
      },
      {
        id: 'roads-primary',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        minzoom: 6,
        filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]],
        paint: {
          'line-color': '#3b6ea5',
          'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1.1, 11, 2.8, 15, 6.2],
        },
      },
      {
        id: 'admin-boundaries-subnational',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'boundary',
        minzoom: 5,
        filter: ['all', ['>=', ['get', 'admin_level'], 3], ['<=', ['get', 'admin_level'], 6]],
        paint: {
          'line-color': '#22d3ee',
          'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.7, 12, 1.4],
          'line-dasharray': [3, 2],
          'line-opacity': 0.45,
        },
      },
      {
        id: 'admin-boundaries-national',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'boundary',
        filter: ['==', ['get', 'admin_level'], 2],
        paint: {
          'line-color': '#38bdf8',
          'line-width': 2.0,
          'line-opacity': 0.8,
        },
      },
      {
        id: 'buildings-footprint-flat',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 13,
        paint: {
          'fill-color': '#13243f',
          'fill-outline-color': '#1e3a5f',
          'fill-opacity': 0.82,
        },
      },
      {
        id: 'buildings-3d',
        type: 'fill-extrusion',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 14,
        filter: ['>', ['coalesce', ['get', 'render_height'], ['get', 'height'], 0], 0],
        paint: {
          'fill-extrusion-color': '#1a3254',
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], ['get', 'height'], 0],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], ['get', 'min_height'], 0],
          'fill-extrusion-opacity': 0.88,
        },
      },
      {
        id: 'waterway-labels',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'waterway',
        minzoom: 7,
        layout: {
          'symbol-placement': 'line',
          'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': 11,
        },
        paint: {
          'text-color': '#67e8f9',
          'text-halo-color': '#050b16',
          'text-halo-width': 1.3,
        },
      },
      {
        id: 'transportation-name-major',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'transportation_name',
        minzoom: 10,
        filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary']]],
        layout: {
          'symbol-placement': 'line',
          'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name'], ['get', 'ref']],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 10, 10, 15, 12],
          'text-max-angle': 30,
        },
        paint: {
          'text-color': '#93c5fd',
          'text-halo-color': '#050b16',
          'text-halo-width': 1.5,
        },
      },
      {
        id: 'transportation-name-minor',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'transportation_name',
        minzoom: 13,
        filter: ['!', ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary']]]],
        layout: {
          'symbol-placement': 'line',
          'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': 10.5,
        },
        paint: {
          'text-color': '#cbd5e1',
          'text-halo-color': '#050b16',
          'text-halo-width': 1.4,
        },
      },
      {
        id: 'poi-dots',
        type: 'circle',
        source: 'openmaptiles',
        'source-layer': 'poi',
        minzoom: 13,
        filter: ['in', ['get', 'class'], ['literal', ['hospital', 'school', 'college', 'university', 'bus', 'railway', 'marketplace', 'park']]],
        paint: {
          'circle-radius': 3.5,
          'circle-color': [
            'match',
            ['get', 'class'],
            'hospital',
            '#f43f5e',
            'school',
            '#38bdf8',
            'college',
            '#38bdf8',
            'university',
            '#38bdf8',
            'park',
            '#34d399',
            '#fbbf24',
          ],
          'circle-stroke-width': 1,
          'circle-stroke-color': '#050b16',
        },
      },
      {
        id: 'poi-labels',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'poi',
        minzoom: 14,
        filter: ['in', ['get', 'class'], ['literal', ['hospital', 'school', 'college', 'university', 'bus', 'railway', 'marketplace', 'park']]],
        layout: {
          'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': 10.5,
          'text-offset': [0, 1.1],
          'text-anchor': 'top',
          'text-optional': true,
        },
        paint: {
          'text-color': '#bae6fd',
          'text-halo-color': '#050b16',
          'text-halo-width': 1.3,
        },
      },
      {
        id: 'place-country',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'place',
        minzoom: 3,
        maxzoom: 8,
        filter: ['==', ['get', 'class'], 'country'],
        layout: {
          'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': 15,
          'text-transform': 'uppercase',
        },
        paint: {
          'text-color': '#f8fafc',
          'text-halo-color': '#050b16',
          'text-halo-width': 2,
        },
      },
      {
        id: 'place-division-city',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'place',
        minzoom: 5,
        maxzoom: 14,
        filter: ['in', ['get', 'class'], ['literal', ['state', 'city']]],
        layout: {
          'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 6, 12, 12, 16],
        },
        paint: {
          'text-color': '#f1f5f9',
          'text-halo-color': '#050b16',
          'text-halo-width': 1.8,
        },
      },
      {
        id: 'place-town-upazila',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'place',
        minzoom: 9,
        filter: ['in', ['get', 'class'], ['literal', ['town', 'village']]],
        layout: {
          'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 9, 11, 14, 13],
        },
        paint: {
          'text-color': '#cbd5e1',
          'text-halo-color': '#050b16',
          'text-halo-width': 1.5,
        },
      },
      {
        id: 'place-neighbourhood',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'place',
        minzoom: 11,
        filter: ['in', ['get', 'class'], ['literal', ['suburb', 'quarter', 'neighbourhood']]],
        layout: {
          'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 11, 11, 15, 13.5],
        },
        paint: {
          'text-color': '#67e8f9',
          'text-halo-color': '#050b16',
          'text-halo-width': 1.5,
        },
      },
    ],
  };

  if (enableTerrain) {
    style.terrain = {
      source: 'terrainDem',
      exaggeration: 1.4,
    };
  }

  return style;
}

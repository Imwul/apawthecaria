import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { labelSides } from './labelSides';
import { HOLD_MS, mapByTouch, newMarkHint } from './mapGesture';
import {
  buildRoadRouteGeometry,
  pointsToPolyString,
  type RoadRouteGeometry
} from './roadGeometry';
import {
  isPlaceMarkerVisible,
  loadMapLayers,
  saveMapLayers,
  type MapLayerState,
  type MapPlace
} from './mapLayers';
import { MapGlyph } from './mapGlyphs';
import { placeDisplayName, renamedPlace, typedPlaceName } from '../placeNames';
import type { MapGlyphKind, MapTerrain } from './mapGlyphTypes';
import { MapNodeAppearance } from './MapNodeAppearance';
import { glyphKindFromLocation, nearestTerrain, terrainFromRegion } from './routeComposer';

/** Ratio between on-screen and layout px, so pointer deltas stay right under the large-screen page zoom. */
const pageZoomOf = (element: HTMLElement): number => {
  const ratio = element.offsetWidth > 0 ? element.getBoundingClientRect().width / element.offsetWidth : 1;
  return Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
};

export type MapClinicOverlay = {
  id: string;
  name: string;
  points: Array<{ id: string; x: number; y: number; hops: number }>;
};

export type MapSavedConnection = {
  id: string;
  kind: 'path' | 'river' | 'waterway';
  from: { id: string; x: number; y: number };
  to: { id: string; x: number; y: number };
};

export type MapPickLocation = {
  id: string;
  name: string;
  region?: string;
  kind?: string;
  x?: number;
  y?: number;
  hasClinic?: boolean;
};

export type MapSelectionIntent = {
  quickConnect?: boolean;
};

export type MapCreatePlaceRequest = {
  x: number;
  y: number;
  kind: MapGlyphKind;
  terrain: MapTerrain;
  name?: string;
};

type PaperMapProps = {
  places: MapPlace[];
  clinicOverlays?: MapClinicOverlay[];
  savedConnections?: MapSavedConnection[];
  selectedPlaceId?: string | null;
  destinationPlaceId?: string | null;
  hideSelectedPlaceSheet?: boolean;
  historyAnchors?: Array<{ id: string; x: number; y: number }>;
  variant?: 'full' | 'companion';
  companionCaption?: string;
  travelEnabled?: boolean;
  travelBlockedReason?: string | null;
  onSelectedPlaceChange?: (placeId: string | null, intent?: MapSelectionIntent) => void;
  onConfirmDestination?: (location: MapPickLocation) => void;
  onTravelRequest?: (location: MapPickLocation) => void;
  onSetCurrentLocation?: (location: MapPickLocation) => void;
  /** Said where the button would be, when the player cannot say where they are. */
  hereNote?: string;
  onCreatePlace?: (request: MapCreatePlaceRequest) => void;
  onMovePlace?: (location: MapPickLocation) => void;
  onEditPlace?: (location: MapPickLocation) => void;
  onDeletePlace?: (location: MapPickLocation) => void;
  onSavePlaces?: () => void;
  canDeletePlace?: (placeId: string) => boolean;
  showTravelRoutes?: boolean;
  veiled?: boolean;
  routePlaceIds?: string[];
  /** The way between two places along the drawn roads, as points; empty where no road leads. */
  roadBetween?: (fromId: string, toId: string) => Array<[number, number]>;
  onOpenFullMap?: () => void;
  onOpenReference?: (request: {
    entryId: string;
    page: number;
    title: string;
    context: Array<{ label: string; value: string }>;
  }) => void;
  currentRegion?: string;
  currentSeasonLabel?: string;
  showRoutePreview?: boolean;
  /** Opens close enough to tell neighbours apart, with the current place in the middle. */
  closeUp?: boolean;
  /** Named elsewhere on the page and to be found here; marks it without opening its sheet. */
  pointedPlaceId?: string | null;
};

const EMPTY_ROUTE: RoadRouteGeometry = { segments: [], missingPairs: [], total: 0 };
const MIN_SCALE = 1;
const MAX_SCALE = 4;
const MAP_VEIL_STORAGE_KEY = 'apawthecaria.mapVeil.v1';

const loadMapVeil = (fallback: boolean): boolean => {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(MAP_VEIL_STORAGE_KEY);
    if (raw === '0') return false;
    if (raw === '1') return true;
  } catch {
    // Preference only.
  }
  return fallback;
};

const saveMapVeil = (on: boolean) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MAP_VEIL_STORAGE_KEY, on ? '1' : '0');
  } catch {
    // Preference only.
  }
};

const placeToPick = (place: MapPlace): MapPickLocation => ({
  id: place.id,
  name: place.name,
  region: place.region,
  kind: place.locationType,
  x: place.x,
  y: place.y,
  hasClinic: place.hasClinic
});

/** The name to read; what is handed back to the app stays the one the place is kept by. */
const shownName = (place: MapPlace): string => placeDisplayName(place.name, { kind: place.locationType, region: place.region });

const placeGlyph = (place: MapPlace): { kind: MapGlyphKind; terrain: MapTerrain | null } => ({
  kind: glyphKindFromLocation({
    kind: place.locationType,
    locationType: place.locationType,
    hasClinic: place.hasClinic
  }),
  terrain: terrainFromRegion(place.region)
});

const connectionHatches = (connection: MapSavedConnection): Array<{ points: string }> => {
  if (connection.kind !== 'waterway') return [];
  const dx = connection.to.x - connection.from.x;
  const dy = connection.to.y - connection.from.y;
  const length = Math.hypot(dx, dy);
  if (length < 1) return [];
  const alongX = dx / length;
  const alongY = dy / length;
  const perpendicularX = -alongY;
  const perpendicularY = alongX;
  const wave = [
    { across: -0.4, nudge: 0 },
    { across: -0.18, nudge: 0.08 },
    { across: 0, nudge: -0.08 },
    { across: 0.18, nudge: 0.08 },
    { across: 0.4, nudge: 0 }
  ];
  return [-1, 1].map(offset => {
    const centerX = connection.from.x + dx * 0.5 + alongX * 0.18 * offset;
    const centerY = connection.from.y + dy * 0.5 + alongY * 0.18 * offset;
    const points = wave.map(point => {
      const x = centerX + perpendicularX * point.across + alongX * point.nudge;
      const y = centerY + perpendicularY * point.across + alongY * point.nudge;
      return `${x},${y}`;
    }).join(' ');
    return { points };
  });
};

export function PaperMap({
  places,
  clinicOverlays = [],
  savedConnections = [],
  selectedPlaceId = null,
  destinationPlaceId = null,
  hideSelectedPlaceSheet = false,
  historyAnchors = [],
  variant = 'full',
  companionCaption,
  travelEnabled = false,
  travelBlockedReason = null,
  onSelectedPlaceChange,
  onConfirmDestination,
  onTravelRequest,
  onSetCurrentLocation,
  hereNote,
  onCreatePlace,
  onMovePlace,
  onEditPlace,
  onDeletePlace,
  onSavePlaces,
  canDeletePlace,
  showTravelRoutes = true,
  veiled = false,
  routePlaceIds = [],
  roadBetween,
  onOpenFullMap,
  onOpenReference,
  currentRegion,
  currentSeasonLabel,
  showRoutePreview = true,
  closeUp = false,
  pointedPlaceId = null
}: PaperMapProps) {
  const isCompanion = variant === 'companion';
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ active: boolean; moved: boolean; startX: number; startY: number; scrollLeft: number; scrollTop: number; modify: boolean } | null>(null);
  const markerMoveRef = useRef<{ id: string; moved: boolean } | null>(null);
  const skipMarkerClickRef = useRef(false);
  const [panLocked, setPanLocked] = useState(false);
  const [veilOn, setVeilOn] = useState(() => loadMapVeil(true));
  const veilVisible = Boolean(veiled && veilOn);
  const [dragPreview, setDragPreview] = useState<Record<string, { x: number; y: number }>>({});
  const [createDraft, setCreateDraft] = useState<{ x: number; y: number; kind: MapGlyphKind; terrain: MapTerrain; name: string } | null>(null);
  const routeIndexById = useMemo(() => {
    const indexes = new Map<string, number>();
    routePlaceIds.forEach((id, index) => {
      if (!indexes.has(id)) indexes.set(id, index);
    });
    return indexes;
  }, [routePlaceIds]);
  const pinchRef = useRef<{ distance: number; scale: number } | null>(null);
  const responsiveZoomAppliedRef = useRef(false);
  const [scale, setScale] = useState(closeUp ? 2.25 : MIN_SCALE);
  const [viewportWidth, setViewportWidth] = useState(720);
  const [layers, setLayers] = useState<MapLayerState>(() => loadMapLayers());
  const [layersOpen, setLayersOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(selectedPlaceId);
  const [seenSelectedPlaceId, setSeenSelectedPlaceId] = useState(selectedPlaceId);
  if (selectedPlaceId !== seenSelectedPlaceId) {
    setSeenSelectedPlaceId(selectedPlaceId);
    setSelectedId(selectedPlaceId);
  }

  useEffect(() => {
    saveMapLayers(layers);
  }, [layers]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const update = () => setViewportWidth(Math.max(240, viewport.clientWidth));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    // 720 is the width assumed before the real one is measured.
    if (responsiveZoomAppliedRef.current || viewportWidth > 700 || scale !== MIN_SCALE) return;
    // At fit-to-width on a phone, hundreds of printed markers sit closer than
    // their hit areas and a tap can select a neighbour. Start zoomed enough to
    // make marker centres distinct; the existing “맞춤” control still restores
    // the full-map overview whenever the player wants it.
    responsiveZoomAppliedRef.current = true;
    setScale(viewportWidth > 520 ? 1.5 : 2.25);
  }, [scale, viewportWidth]);

  const placeById = useMemo(() => new Map(places.map(place => [place.id, place])), [places]);
  const currentPlace = places.find(place => place.isCurrent) || null;
  const selectedPlace = selectedId ? placeById.get(selectedId) || null : null;
  const presentTypes = useMemo(
    () => Array.from(new Set(places.map(place => place.locationType))),
    [places]
  );

  /** Lines over the map run along its own roads; without them, along the roads read off the print. */
  const routeAlong = useCallback((stops: Array<{ id?: string; x: number; y: number }>): RoadRouteGeometry => {
    if (!roadBetween) return buildRoadRouteGeometry(stops);
    const segments: RoadRouteGeometry['segments'] = [];
    const missingPairs: RoadRouteGeometry['missingPairs'] = [];
    for (let index = 0; index < stops.length - 1; index++) {
      const from = stops[index].id || '';
      const to = stops[index + 1].id || '';
      const points = from && to ? roadBetween(from, to) : [];
      if (points.length >= 2) segments.push({ id: `${from}->${to}`, from, to, points, mapped: true, kind: 'road' });
      else missingPairs.push({ from, to });
    }
    return { segments, missingPairs, total: Math.max(0, stops.length - 1) };
  }, [roadBetween]);

  const previewGeometry = useMemo(() => {
    if (!showTravelRoutes || !layers.currentRoute || !currentPlace || !selectedPlace || selectedPlace.id === currentPlace.id) {
      return EMPTY_ROUTE;
    }
    return routeAlong([
      { id: currentPlace.id, x: currentPlace.x, y: currentPlace.y },
      { id: selectedPlace.id, x: selectedPlace.x, y: selectedPlace.y }
    ]);
  }, [showTravelRoutes, layers.currentRoute, currentPlace, selectedPlace, routeAlong]);

  const recentGeometry = useMemo(() => {
    if (!showTravelRoutes || !layers.currentRoute || selectedPlace || historyAnchors.length < 2) return EMPTY_ROUTE;
    return routeAlong(historyAnchors.slice(-2));
  }, [showTravelRoutes, layers.currentRoute, selectedPlace, historyAnchors, routeAlong]);

  const historyGeometry = useMemo(() => {
    if (!showTravelRoutes || !layers.travelHistory || historyAnchors.length < 2) return EMPTY_ROUTE;
    const stops = selectedPlace || !layers.currentRoute ? historyAnchors : historyAnchors.slice(0, -1);
    return stops.length >= 2 ? routeAlong(stops) : EMPTY_ROUTE;
  }, [showTravelRoutes, layers.travelHistory, layers.currentRoute, selectedPlace, historyAnchors, routeAlong]);

  const contentWidth = Math.round(viewportWidth * scale);

  // The note about a mark is printed beside a large map and below any other. Below, picking a mark brings its note up.
  const sheetRef = useRef<HTMLElement>(null);
  const notedRef = useRef(selectedId);
  useEffect(() => {
    const noted = createDraft ? `new:${createDraft.x}:${createDraft.y}` : selectedId;
    if (noted === notedRef.current) return;
    notedRef.current = noted;
    const sheet = sheetRef.current;
    if (noted && sheet && sheet.offsetTop > (viewportRef.current?.offsetTop ?? 0)) sheet.scrollIntoView({ block: 'nearest' });
  }, [createDraft, selectedId]);

  const selectPlace = useCallback((placeId: string | null, intent?: MapSelectionIntent) => {
    setSelectedId(placeId);
    onSelectedPlaceChange?.(placeId, intent);
  }, [onSelectedPlaceChange]);

  const centerOnPlace = useCallback((place: MapPlace) => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;
    const height = content.clientHeight;
    viewport.scrollLeft = (place.x / 100) * contentWidth - viewport.clientWidth / 2;
    viewport.scrollTop = (place.y / 100) * height - viewport.clientHeight / 2;
  }, [contentWidth]);

  const applyScale = useCallback((nextScale: number, originX?: number, originY?: number) => {
    const viewport = viewportRef.current;
    const clamped = Math.min(MAX_SCALE, Math.max(MIN_SCALE, nextScale));
    if (!viewport) {
      setScale(clamped);
      return;
    }
    const prevWidth = Math.round(viewportWidth * scale);
    const nextWidth = Math.round(viewportWidth * clamped);
    const ratio = prevWidth === 0 ? 1 : nextWidth / prevWidth;
    const localX = originX ?? viewport.scrollLeft + viewport.clientWidth / 2;
    const localY = originY ?? viewport.scrollTop + viewport.clientHeight / 2;
    setScale(clamped);
    requestAnimationFrame(() => {
      viewport.scrollLeft = localX * ratio - (originX !== undefined ? originX - viewport.scrollLeft : viewport.clientWidth / 2);
      viewport.scrollTop = localY * ratio - (originY !== undefined ? originY - viewport.scrollTop : viewport.clientHeight / 2);
    });
  }, [scale, viewportWidth]);

  const [seenCurrentId, setSeenCurrentId] = useState(currentPlace?.id || null);
  const currentId = currentPlace?.id || null;
  const currentChanged = Boolean(seenCurrentId && currentId && seenCurrentId !== currentId);
  if (currentId !== seenCurrentId) {
    setSeenCurrentId(currentId);
    if (currentChanged) setSelectedId(null);
  }
  useEffect(() => {
    if (currentChanged && currentPlace) centerOnPlace(currentPlace);
  }, [centerOnPlace, currentChanged, currentPlace]);

  // The picture gives the map its height, so a place can only be centred once it is there.
  const [pictureReady, setPictureReady] = useState(false);
  const openedAt = useRef<string | null>(null);
  useEffect(() => {
    if (scale === MIN_SCALE || !(closeUp || responsiveZoomAppliedRef.current) || !pictureReady || !currentPlace || !viewportRef.current || openedAt.current === currentPlace.id
      || Math.max(240, viewportRef.current.clientWidth) !== viewportWidth) return;
    openedAt.current = currentPlace.id;
    centerOnPlace(currentPlace);
  }, [centerOnPlace, closeUp, currentPlace, pictureReady, scale, viewportWidth]);

  const pointedPlace = pointedPlaceId ? placeById.get(pointedPlaceId) : undefined;
  useEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!pointedPlace || !viewport || !content) return;
    const left = (pointedPlace.x / 100) * contentWidth - viewport.scrollLeft;
    const top = (pointedPlace.y / 100) * content.clientHeight - viewport.scrollTop;
    if (left < 40 || top < 40 || left > viewport.clientWidth - 40 || top > viewport.clientHeight - 40) centerOnPlace(pointedPlace);
  }, [centerOnPlace, contentWidth, pointedPlace]);

  const destinationPlace = destinationPlaceId ? placeById.get(destinationPlaceId) : undefined;
  const [plateSides, setPlateSides] = useState('');
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!destinationPlace || !viewport) return;
    const place = () => setPlateSides(labelSides({
      left: (destinationPlace.x / 100) * contentWidth - viewport.scrollLeft,
      top: (destinationPlace.y / 100) * (contentRef.current?.clientHeight || 0) - viewport.scrollTop
    }, { width: viewport.clientWidth, height: viewport.clientHeight }));
    place();
    viewport.addEventListener('scroll', place, { passive: true });
    return () => viewport.removeEventListener('scroll', place);
  }, [contentWidth, destinationPlace, pictureReady]);

  useEffect(() => {
    saveMapVeil(veilOn);
  }, [veilOn]);

  useEffect(() => {
    const typingTarget = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      return Boolean(target && target.closest('input, textarea, select, [contenteditable="true"]'));
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Escape') {
        if (searchOpen) {
          setSearchOpen(false);
          return;
        }
        if (layersOpen) {
          setLayersOpen(false);
          return;
        }
        selectPlace(null);
        return;
      }
      if (veiled && !typingTarget(event) && (event.key === 'v' || event.key === 'V')) {
        event.preventDefault();
        setVeilOn(on => !on);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [layersOpen, searchOpen, selectPlace, veiled]);

  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return places.slice(0, 8);
    return places.filter(place =>
      shownName(place).toLowerCase().includes(query)
      || place.id.toLowerCase().includes(query)
      || (place.regionLabel || '').toLowerCase().includes(query)
    ).slice(0, 8);
  }, [places, searchQuery]);

  const holdRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(holdRef.current), []);

  const startDrag = (clientX: number, clientY: number, modify = false) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    dragRef.current = {
      active: true,
      moved: false,
      startX: clientX,
      startY: clientY,
      scrollLeft: viewport.scrollLeft,
      scrollTop: viewport.scrollTop,
      modify
    };
  };

  const moveDrag = (clientX: number, clientY: number) => {
    if (panLocked) {
      const moving = markerMoveRef.current;
      if (!moving) return;
      const point = percentFromClient(clientX, clientY);
      if (!point) return;
      moving.moved = true;
      setDragPreview(current => ({ ...current, [moving.id]: {
        x: Math.max(0.4, Math.min(99.6, point.x)),
        y: Math.max(0.4, Math.min(99.6, point.y))
      } }));
      return;
    }
    const viewport = viewportRef.current;
    const drag = dragRef.current;
    if (!viewport || !drag?.active) return;
    const zoom = pageZoomOf(viewport);
    const dx = (clientX - drag.startX) / zoom;
    const dy = (clientY - drag.startY) / zoom;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    viewport.scrollLeft = drag.scrollLeft - dx;
    viewport.scrollTop = drag.scrollTop - dy;
  };

  const percentFromClient = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const content = contentRef.current;
    if (!content) return null;
    const rect = content.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * 100,
      y: ((clientY - rect.top) / rect.height) * 100
    };
  };

  const finishMarkerMove = () => {
    const moving = markerMoveRef.current;
    if (!moving) return false;
    markerMoveRef.current = null;
    const preview = dragPreview[moving.id];
    if (moving.moved && preview && onMovePlace) {
      skipMarkerClickRef.current = true;
      const place = placeById.get(moving.id);
      if (place) onMovePlace({ ...placeToPick(place), x: preview.x, y: preview.y });
      return true;
    }
    if (!moving.moved) {
      const place = placeById.get(moving.id);
      if (place) {
        selectPlace(place.id);
      }
    }
    return true;
  };

  useEffect(() => {
    if (!panLocked) return;
    const onMove = (event: MouseEvent) => {
      if (markerMoveRef.current) moveDrag(event.clientX, event.clientY);
    };
    const onUp = () => {
      if (markerMoveRef.current) finishMarkerMove();
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  });

  const endBackgroundGesture = () => {
    if (finishMarkerMove()) return;
    const drag = dragRef.current;
    if (!drag?.active) {
      dragRef.current = drag ? { ...drag, active: false } : null;
      return;
    }
    dragRef.current = { ...drag, active: false };
    if (drag.moved) return;
    if (drag.modify && onCreatePlace) {
      const point = percentFromClient(drag.startX, drag.startY);
      if (point && point.x >= 0 && point.x <= 100 && point.y >= 0 && point.y <= 100) {
        const inferred = nearestTerrain(point.x, point.y, places.map(place => ({
          x: place.x,
          y: place.y,
          region: place.region
        }))) || 'Forest';
        setCreateDraft({
          x: Math.max(1, Math.min(99, point.x)),
          y: Math.max(1, Math.min(99, point.y)),
          kind: 'Wilds',
          terrain: inferred,
          name: ''
        });
        selectPlace(null);
        return;
      }
    }
    selectPlace(null);
  };

  const handleBackgroundPointerDown = (event: React.MouseEvent | React.TouchEvent) => {
    if ('button' in event && event.button !== 0) return;
    const point = 'touches' in event ? event.touches[0] : event;
    if (!point) return;
    const modify = 'metaKey' in event ? Boolean(event.metaKey || event.ctrlKey) : false;
    if (panLocked && !modify) return;
    startDrag(point.clientX, point.clientY, modify);
    if (modify || !onCreatePlace || !mapByTouch()) return;
    // A finger has no key to hold: resting on an empty spot says the same thing.
    const drag = dragRef.current;
    window.clearTimeout(holdRef.current);
    holdRef.current = window.setTimeout(() => {
      if (dragRef.current !== drag || !drag?.active || drag.moved) return;
      drag.modify = true;
      endBackgroundGesture();
    }, HOLD_MS);
  };

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = viewport.getBoundingClientRect();
      const zoom = pageZoomOf(viewport);
      const originX = viewport.scrollLeft + (event.clientX - rect.left) / zoom;
      const originY = viewport.scrollTop + (event.clientY - rect.top) / zoom;
      const delta = event.deltaY > 0 ? -0.18 : 0.18;
      applyScale(scale + delta, originX, originY);
    };
    viewport.addEventListener('wheel', onWheel, { passive: false });
    return () => viewport.removeEventListener('wheel', onWheel);
  }, [applyScale, scale]);

  const handleTouchStart = (event: React.TouchEvent) => {
    if (event.touches.length === 2) {
      const [a, b] = [event.touches[0], event.touches[1]];
      pinchRef.current = {
        distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        scale
      };
      dragRef.current = null;
      return;
    }
    handleBackgroundPointerDown(event);
  };

  const handleTouchMove = (event: React.TouchEvent) => {
    if (event.touches.length === 2 && pinchRef.current) {
      const [a, b] = [event.touches[0], event.touches[1]];
      const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinchRef.current.distance > 0) {
        applyScale(pinchRef.current.scale * (distance / pinchRef.current.distance));
      }
      return;
    }
    const point = event.touches[0];
    if (point) moveDrag(point.clientX, point.clientY);
  };

  const previewUnmapped = Boolean(selectedPlace && currentPlace && selectedPlace.id !== currentPlace.id && previewGeometry.missingPairs.length > 0);
  const previewUsesWaterway = Boolean(selectedPlace?.usesWaterway) || previewGeometry.segments.some(segment => segment.kind === 'waterway');
  const selectedCanTravel = Boolean(
    selectedPlace
    && !selectedPlace.isCurrent
    && (selectedPlace.moveReason
      ? selectedPlace.moveReason === 'legal'
      : selectedPlace.hopsFromCurrent !== null && selectedPlace.hopsFromCurrent > 0)
  );
  const moveReasonText = selectedPlace && !selectedPlace.isCurrent
    ? selectedPlace.moveReason === 'legal'
      ? `${selectedPlace.moveCost === 0 ? '오늘 갈 수 있어요' : `${selectedPlace.moveCost ?? selectedPlace.hopsFromCurrent}경로면 닿아요`}. 하루가 지나고, 닿으면 ${selectedPlace.encounterKind === 'social' ? '사교' : '여정'} 조우를 만나요.`
      : selectedPlace.moveReason === 'too-close'
        ? '속도만큼 경로를 모두 써야 합니다. 여기는 더 가깝습니다.'
        : selectedPlace.moveReason === 'too-far'
          ? '오늘 가기에는 멀어요.'
          : selectedPlace.moveReason === 'loch-locked'
            ? '물 위에서는 묵을 수 없어서 지나가기만 해요.'
            : selectedPlace.moveReason === 'disconnected'
              ? '오늘 갈 수 있는 길이 없어요.'
              : null
    : null;
  const searchHasQuery = searchQuery.trim().length > 0;

  return (
    <section className={`paper-map${isCompanion ? ' paper-map--companion' : hideSelectedPlaceSheet ? '' : ' paper-map--noted'}${panLocked ? ' paper-map--locked' : ''}${veilVisible ? ' paper-map--veiled' : ''}`} aria-label="Bristley Woods 지도">
      <div
        ref={viewportRef}
        className="paper-map__viewport"
        onMouseDown={handleBackgroundPointerDown}
        onMouseMove={event => moveDrag(event.clientX, event.clientY)}
        onMouseUp={endBackgroundGesture}
        onMouseLeave={() => {
          if (dragRef.current?.active) endBackgroundGesture();
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={() => {
          pinchRef.current = null;
          endBackgroundGesture();
        }}
      >
        <div ref={contentRef} className="paper-map__content" style={{ width: `${contentWidth}px` }}>
          <img
            onLoad={() => setPictureReady(true)}
            src="/Apawthecaria Map Back.jpg"
            alt="Bristley Woods 지도 후면"
            draggable={false}
            onDragStart={event => event.preventDefault()}
          />
          {veilVisible && <div className="paper-map__veil" aria-hidden="true" />}
          <svg className="paper-map__overlay" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {savedConnections.map(connection => (
              <g key={connection.id}>
                <line
                  className={`paper-map__saved-connection paper-map__saved-connection--${connection.kind}`}
                  x1={connection.from.x}
                  y1={connection.from.y}
                  x2={connection.to.x}
                  y2={connection.to.y}
                />
                {connectionHatches(connection).map((hatch, index) => (
                  <polyline
                    key={`${connection.id}:hatch:${index}`}
                    className="paper-map__saved-connection-hatch"
                    points={hatch.points}
                  />
                ))}
              </g>
            ))}
            {historyGeometry.segments.map((segment, index) => (
              <polyline
                key={`history:${segment.id}:${index}`}
                className={segment.kind === 'waterway' ? 'paper-map__waterway' : 'paper-map__history'}
                points={pointsToPolyString(segment.points)}
                fill="none"
              />
            ))}
            {recentGeometry.segments.map((segment, index) => (
              <polyline
                key={`recent:${segment.id}:${index}`}
                className={segment.kind === 'waterway' ? 'paper-map__waterway' : 'paper-map__recent'}
                points={pointsToPolyString(segment.points)}
                fill="none"
              />
            ))}
            {showRoutePreview && previewGeometry.segments.map((segment, index) => (
              <polyline
                key={`preview:${segment.id}:${index}`}
                className={segment.kind === 'waterway' ? 'paper-map__waterway' : 'paper-map__preview'}
                points={pointsToPolyString(segment.points)}
                fill="none"
              />
            ))}
            {layers.clinicService && clinicOverlays.map((clinic, index) => {
              if (clinic.points.length === 0) return null;
              const xs = clinic.points.map(point => point.x);
              const ys = clinic.points.map(point => point.y);
              const minX = Math.min(...xs);
              const maxX = Math.max(...xs);
              const minY = Math.min(...ys);
              const maxY = Math.max(...ys);
              const x = (minX + maxX) / 2;
              const y = (minY + maxY) / 2;
              return (
                <g key={`clinic:${clinic.id}`}>
                  <ellipse
                    className="paper-map__clinic"
                    cx={x}
                    cy={y}
                    rx={Math.max(4, (maxX - minX) / 2 + 2)}
                    ry={Math.max(3, (maxY - minY) / 2 + 2)}
                    transform={`rotate(${index % 2 === 0 ? -6 : 6} ${x} ${y})`}
                  />
                  {clinic.points.map(point => (
                    <circle
                      key={`${clinic.id}:${point.id}`}
                      className={point.hops === 0 ? 'paper-map__clinic-core' : 'paper-map__clinic-dot'}
                      cx={point.x}
                      cy={point.y}
                      r={point.hops === 0 ? 0.38 : 0.22}
                    />
                  ))}
                </g>
              );
            })}
          </svg>

          {places.map(place => {
            const visible = isPlaceMarkerVisible(place, layers, selectedId);
            if (!visible) return null;
            const selected = selectedId === place.id;
            const destination = destinationPlaceId === place.id;
            const routeIndex = routeIndexById.get(place.id);
            const glyph = placeGlyph(place);
            const position = dragPreview[place.id] || place;
            return (
              <div
                key={place.id}
                className="map-location-marker"
                style={{
                  left: `${position.x}%`,
                  top: `${position.y}%`,
                  // Named places must remain tappable when a dense Wilds marker
                  // shares almost the same map coordinate.
                  zIndex: destination ? 10 : place.isCurrent ? 9 : selected ? 8 : routeIndex !== undefined ? 7 : place.locationType === 'Wilds' ? 3 : 4
                }}
              >
                <button
                  type="button"
                  className={[
                    'map-location-hit',
                    place.isCurrent ? 'is-current' : '',
                    destination ? 'is-destination' : '',
                    selected || place.id === pointedPlaceId ? 'is-picked' : '',
                    place.moveReason === 'legal' || place.offered ? 'is-reachable' : '',
                    routeIndex !== undefined ? 'is-route' : '',
                    panLocked ? 'is-movable' : '',
                    place.visited ? 'is-visited' : 'is-unvisited'
                  ].filter(Boolean).join(' ')}
                  aria-label={`${shownName(place)}${place.isCurrent ? ', 지금 있는 곳' : ''}${destination ? ', 여정 목적지' : ''}`}
                  aria-pressed={selected}
                  data-map-place-id={place.id}
                  onMouseDown={event => {
                    event.stopPropagation();
                    if (!panLocked || event.button !== 0 || event.shiftKey) return;
                    markerMoveRef.current = { id: place.id, moved: false };
                    selectPlace(place.id);
                  }}
                  onTouchStart={event => {
                    event.stopPropagation();
                    if (!panLocked) return;
                    const touch = event.touches[0];
                    if (!touch) return;
                    markerMoveRef.current = { id: place.id, moved: false };
                    selectPlace(place.id);
                  }}
                  onClick={event => {
                    event.stopPropagation();
                    if (skipMarkerClickRef.current) {
                      skipMarkerClickRef.current = false;
                      return;
                    }
                    selectPlace(place.id, { quickConnect: event.shiftKey });
                              }}
                >
                  <span className="map-location-dot" aria-hidden="true">
                    <MapGlyph kind={glyph.kind} terrain={glyph.terrain} size={place.locationType === 'Wilds' ? 10 : 14} />
                  </span>
                  {place.isCurrent && <span className="map-location-ring" aria-hidden="true" />}
                  {place.isCurrent && <span className="map-location-here" aria-hidden="true">지금 여기</span>}
                  {selected && !place.isCurrent && <span className="map-location-ring map-location-ring--selected" aria-hidden="true" />}
                  {destination && <span className="map-location-ring map-location-ring--destination" aria-hidden="true" />}
                  {routeIndex !== undefined && !place.isCurrent && (
                    <span className="map-location-order">{routeIndex + 1}</span>
                  )}
                  {place.mapRecordLabels && place.mapRecordLabels.length > 0 && (
                    <span
                      className="map-location-record"
                      title={`지도 기록: ${place.mapRecordLabels.join(' · ')}`}
                      aria-label={`지도 기록 ${place.mapRecordLabels.join(' · ')}`}
                    >기록</span>
                  )}
                  {destination && (
                    <span className={`map-location-destination ${plateSides}`} aria-hidden="true">
                      <span>여정 목적지</span>
                      <strong>{shownName(place)}</strong>
                    </span>
                  )}
                </button>

              </div>
            );
          })}
        </div>
      </div>

      <div className="paper-map__tools">
      <div className="paper-map__controls" aria-label="지도 조절">
        <button type="button" onClick={() => applyScale(scale - 0.25)} aria-label="축소">−</button>
        <button type="button" onClick={() => applyScale(scale + 0.25)} aria-label="확대">+</button>
        <button type="button" onClick={() => { setScale(1); if (viewportRef.current) { viewportRef.current.scrollLeft = 0; viewportRef.current.scrollTop = 0; } }} aria-label="지도 맞춤">맞춤</button>
        <button
          type="button"
          onClick={() => currentPlace && centerOnPlace(currentPlace)}
          disabled={!currentPlace}
          aria-label="현재 위치로"
        >
          현재
        </button>
        <button
          type="button"
          className={panLocked ? 'is-open' : ''}
          aria-pressed={panLocked}
          aria-label={panLocked ? '지도 이동 잠금 해제' : '지도 이동 잠그기'}
          onClick={() => setPanLocked(locked => !locked)}
        >
          {panLocked ? '잠금 중' : '이동 잠금'}
        </button>
        {veiled && (
          <button
            type="button"
            className={veilOn ? 'is-open' : ''}
            aria-pressed={veilOn}
            aria-keyshortcuts="v"
            aria-label={veilOn ? '지도 가림막 끄기 (V)' : '지도 가림막 켜기 (V)'}
            onClick={() => setVeilOn(on => !on)}
          >
            {veilOn ? '가림막 켜짐' : '가림막'}
          </button>
        )}
        <button
          type="button"
          className={searchOpen ? 'is-open' : ''}
          onClick={() => { setSearchOpen(open => !open); setLayersOpen(false); }}
          aria-expanded={searchOpen}
          aria-label="장소 검색"
        >
          검색
        </button>
        <button
          type="button"
          className={layersOpen ? 'is-open' : ''}
          onClick={() => { setLayersOpen(open => !open); setSearchOpen(false); }}
          aria-expanded={layersOpen}
          aria-label="겹침 설정"
        >
          겹침
        </button>
        {onOpenReference && (
          <button
            type="button"
            onClick={() => onOpenReference({
              entryId: `region:${currentRegion || 'Forest'}`,
              page: 23,
              title: '이동 규칙',
              context: [
                { label: '현재 위치', value: currentPlace ? shownName(currentPlace) : '미기록' },
                { label: '현재 계절', value: currentSeasonLabel || '미기록' }
              ]
            })}
          >
            지역
          </button>
        )}
        {onOpenFullMap && <button type="button" onClick={onOpenFullMap}>큰 지도</button>}
      </div>

      {searchOpen && (
        <div className="paper-map__popover paper-map__search" role="search">
          <input
            type="search"
            value={searchQuery}
            onChange={event => setSearchQuery(event.target.value)}
            placeholder="장소 이름"
            aria-label="장소 이름 검색"
            autoFocus
          />
          <ul>
            {searchResults.length === 0 && searchHasQuery && (
              <li className="paper-map__search-empty">해당하는 장소가 없습니다.</li>
            )}
            {searchResults.map(place => (
              <li key={place.id}>
                <button
                  type="button"
                  onClick={() => {
                    selectPlace(place.id);
                    centerOnPlace(place);
                    setSearchOpen(false);
                  }}
                >
                  {shownName(place)}
                  <small>{place.locationTypeLabel}</small>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {layersOpen && (
        <div className="paper-map__popover paper-map__layers" role="dialog" aria-label="지도 겹침">
          <section>
            <h3>장소</h3>
            <label><input type="checkbox" checked={layers.placeMarkers} onChange={event => setLayers(current => ({ ...current, placeMarkers: event.target.checked }))} /> 장소 표시</label>
            <label><input type="checkbox" checked={layers.visitedPlaces} onChange={event => setLayers(current => ({ ...current, visitedPlaces: event.target.checked }))} /> 방문한 곳</label>
            <label><input type="checkbox" checked={layers.unvisitedPlaces} onChange={event => setLayers(current => ({ ...current, unvisitedPlaces: event.target.checked }))} /> 미방문</label>
            {presentTypes.length > 0 && (
              <div className="paper-map__layer-sub">
                <h4>장소 유형</h4>
                {presentTypes.map(type => (
                  <label key={type}>
                    <input
                      type="checkbox"
                      checked={!layers.hiddenPlaceTypes.includes(type)}
                      onChange={event => setLayers(current => ({
                        ...current,
                        hiddenPlaceTypes: event.target.checked
                          ? current.hiddenPlaceTypes.filter(item => item !== type)
                          : [...current.hiddenPlaceTypes, type]
                      }))}
                    />
                    {places.find(place => place.locationType === type)?.locationTypeLabel || type}
                  </label>
                ))}
              </div>
            )}
          </section>
          {showTravelRoutes && (
            <section>
              <h3>이동</h3>
              <label><input type="checkbox" checked={layers.currentRoute} onChange={event => setLayers(current => ({ ...current, currentRoute: event.target.checked }))} /> 현재 경로</label>
              <label><input type="checkbox" checked={layers.travelHistory} onChange={event => setLayers(current => ({ ...current, travelHistory: event.target.checked }))} /> 지난 경로</label>
            </section>
          )}
          <section>
            <h3>서비스</h3>
            <label><input type="checkbox" checked={layers.clinicService} onChange={event => setLayers(current => ({ ...current, clinicService: event.target.checked }))} /> 약제소 / 서비스</label>
          </section>
        </div>
      )}
      </div>

      {!isCompanion && !hideSelectedPlaceSheet && !selectedPlace && !createDraft && (
        <p className="paper-map__sheet paper-map__sheet--waiting">지도의 표시를 누르면 어떤 곳인지 여기에 나와요.</p>
      )}

      {createDraft && onCreatePlace && (
        <aside ref={sheetRef} className="paper-map__sheet" aria-label="새 표시 고르기">
          <div>
            <strong>어떤 표시를 남길까요?</strong>
            <span>{newMarkHint(mapByTouch()).here} 형태와 지형색을 고른 뒤 남깁니다.</span>
          </div>
          <MapNodeAppearance
            key={`create:${createDraft.x}:${createDraft.y}`}
            kind={createDraft.kind}
            terrain={createDraft.terrain}
            name={createDraft.name}
            onChange={next => setCreateDraft(current => current ? {
              ...current,
              kind: next.kind,
              terrain: next.terrain || current.terrain,
              name: next.name ?? current.name
            } : current)}
          />
          <div className="paper-map__sheet-actions">
            <button
              type="button"
              onClick={() => {
                onCreatePlace(createDraft);
                setCreateDraft(null);
              }}
            >
              이 자리에 남기기
            </button>
            <button type="button" onClick={() => setCreateDraft(null)}>취소</button>
          </div>
        </aside>
      )}

      {selectedPlace && !hideSelectedPlaceSheet && !createDraft && (
        <aside ref={sheetRef} className="paper-map__sheet" aria-label="선택한 표시">
          <div>
            <strong>{shownName(selectedPlace)}</strong>
            <span>
              {selectedPlace.isCurrent ? '지금 있는 곳' : selectedPlace.visited ? '가 본 곳' : '아직 안 가 본 곳'}
              {selectedPlace.locationTypeLabel ? ` · ${selectedPlace.locationTypeLabel}` : ''}
            </span>
            {showTravelRoutes && moveReasonText && <span>{moveReasonText}</span>}
            {showTravelRoutes && selectedPlace.moveNote && <span>{selectedPlace.moveNote}</span>}
            {showTravelRoutes && selectedPlace.willSoak && (
              <span className="paper-map__waterway-note">물길을 헤엄치면 재료와 물에 약한 물건이 젖어 못 쓰게 돼요.</span>
            )}
            {showTravelRoutes && previewUsesWaterway && !selectedPlace.willSoak && (
              <span className="paper-map__waterway-note">파란 물길입니다. 호수·강 야생에서는 멈추지 않습니다.</span>
            )}
            {showTravelRoutes && previewUnmapped && <span className="paper-map__unmapped">경로를 아직 지도에 그리지 못했습니다.</span>}
            {selectedPlace.mapRecordLabels && selectedPlace.mapRecordLabels.length > 0 && (
              <span className="paper-map__map-records">지도 기록 · {selectedPlace.mapRecordLabels.join(' · ')}</span>
            )}
          </div>
          {onEditPlace && (
            <MapNodeAppearance
              key={selectedPlace.id}
              kind={placeGlyph(selectedPlace).kind}
              terrain={placeGlyph(selectedPlace).terrain}
              name={typedPlaceName(selectedPlace.name)}
              onChange={next => onEditPlace({
                ...placeToPick(selectedPlace),
                kind: next.kind,
                region: next.terrain || undefined,
                hasClinic: next.kind === 'Clinic',
                name: renamedPlace(next.name, selectedPlace.name)
              })}
            />
          )}
          {hereNote && !onSetCurrentLocation && !selectedPlace.isCurrent && <p>{hereNote}</p>}
          <div className="paper-map__sheet-actions">
            {onConfirmDestination && !selectedPlace.isCurrent && selectedPlace.id !== destinationPlaceId && (
              <button type="button" onClick={() => onConfirmDestination(placeToPick(selectedPlace))}>
                이곳을 여정 목적지로
              </button>
            )}
            {onSetCurrentLocation && !selectedPlace.isCurrent && (
              <button type="button" onClick={() => onSetCurrentLocation(placeToPick(selectedPlace))}>
                여기를 지금 있는 곳으로
              </button>
            )}
            {onMovePlace && (
              <button type="button" onClick={() => setPanLocked(true)}>
                {panLocked ? '끌어 자리를 고치세요' : '자리 고치려면 이동 잠금'}
              </button>
            )}
            {onDeletePlace && (!canDeletePlace || canDeletePlace(selectedPlace.id)) && (
              <button type="button" className="paper-map__delete" onClick={() => onDeletePlace(placeToPick(selectedPlace))}>
                이 표시 지우기
              </button>
            )}
            {onTravelRequest && selectedCanTravel && (
              <button
                type="button"
                disabled={!travelEnabled}
                onClick={() => onTravelRequest(placeToPick(selectedPlace))}
              >
                {travelEnabled ? '여기로 이동' : (travelBlockedReason || '지금은 이동할 수 없습니다')}
              </button>
            )}
            <button type="button" onClick={() => selectPlace(null)}>닫기</button>
          </div>
        </aside>
      )}

      <div className="paper-map__below">
        {onSavePlaces && (
          <button type="button" className="paper-map__save" onClick={onSavePlaces}>
            표시 저장
          </button>
        )}
        {companionCaption && !selectedPlace && !createDraft && (
          <p className="paper-map__caption">{companionCaption}</p>
        )}
      </div>
    </section>
  );
}

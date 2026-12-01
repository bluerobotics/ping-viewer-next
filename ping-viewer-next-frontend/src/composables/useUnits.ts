import { listenToDatalakeVariable } from '@bluerobotics/cockpit-api';
import { Measure, feet, meters, nauticalMiles } from 'safe-units';
import type { ComputedRef, Ref } from 'vue';
import { computed, ref, watch } from 'vue';
import type { UnitSystem } from './useViewerSettings';
import { updateViewerSettings, viewerSettings } from './useViewerSettings';

export type DistanceUnit = 'm' | 'ft' | 'nmi';
export type DepthUnit = 'm' | 'ft';

interface UnitDefinition {
  label: string;
  metersPerUnit: number;
}

const DISTANCE_UNITS: Record<DistanceUnit, UnitDefinition> = {
  m: { label: 'meters', metersPerUnit: 1 },
  ft: { label: 'feet', metersPerUnit: Measure.of(1, feet).valueIn(meters) },
  nmi: { label: 'nautical miles', metersPerUnit: Measure.of(1, nauticalMiles).valueIn(meters) },
};

const DEPTH_UNITS: DepthUnit[] = ['m', 'ft'];

interface FallbackUnits {
  distance: DistanceUnit;
  depth: DepthUnit;
}

const metricFallback: FallbackUnits = {
  distance: 'm',
  depth: 'm',
};

const imperialFallback: FallbackUnits = {
  distance: 'ft',
  depth: 'ft',
};

const unitSystem = ref<UnitSystem>('metric');
// Last value known to the service, whether it was received or sent
let synced: UnitSystem = 'metric';

// Null until Cockpit sends its own choice, so the preference above reads until then.
const cockpitDistanceUnit = ref<DistanceUnit | null>(null);
const cockpitDepthUnit = ref<DepthUnit | null>(null);

const fallbackUnits = computed(() =>
  unitSystem.value === 'imperial' ? imperialFallback : metricFallback
);

const distanceUnit = computed<DistanceUnit>(
  () => cockpitDistanceUnit.value ?? fallbackUnits.value.distance
);
const depthUnit = computed<DepthUnit>(() => cockpitDepthUnit.value ?? fallbackUnits.value.depth);

const isImperial = computed(() => depthUnit.value === 'ft');
const speedUnit = computed(() => (isImperial.value ? 'ft/s' : 'm/s'));

const distanceLabel = computed(() => DISTANCE_UNITS[distanceUnit.value].label);
const depthLabel = computed(() => DISTANCE_UNITS[depthUnit.value].label);

watch(
  viewerSettings,
  (settings) => {
    if (settings) {
      synced = settings.unit_system;
      unitSystem.value = settings.unit_system;
    }
  },
  { immediate: true }
);

watch(unitSystem, (value) => {
  if (value === synced) return;
  synced = value;
  updateViewerSettings({ unit_system: value }).catch((error) => {
    console.error('Failed to save unit system:', error);
  });
});

// Inside Cockpit the widget follows the vehicle operator's units, which Cockpit only sends when
// they change. It publishes a unit per quantity, so nautical and custom preferences still read
// correctly. A unit the widget cannot render falls back to meters.
if (window.parent !== window) {
  listenToDatalakeVariable('UNITS/smallDistance', (value: string) => {
    if (!isDistanceUnit(value)) return;
    cockpitDistanceUnit.value = value;
  });

  listenToDatalakeVariable('UNITS/depth', (value: string) => {
    if (!isDepthUnit(value)) return;
    cockpitDepthUnit.value = value;
  });
}

function isDistanceUnit(value: string): value is DistanceUnit {
  return Object.hasOwn(DISTANCE_UNITS, value);
}

function isDepthUnit(value: string): value is DepthUnit {
  return (DEPTH_UNITS as string[]).includes(value);
}

function convertFromMeters(valueInMeters: number, unit: DistanceUnit): number {
  return valueInMeters / DISTANCE_UNITS[unit].metersPerUnit;
}

// Nautical miles are small enough that a range would round to 0 at the decimals the caller asked
// for, so those keep just enough places to stay readable.
function precisionFor(value: number, decimals: number): number {
  if (!Number.isFinite(value) || value === 0) return decimals;
  let places = decimals;
  while (places < 6 && Number(value.toFixed(places)) === 0) {
    places += 1;
  }
  return places;
}

function formatMeters(valueInMeters: number, unit: DistanceUnit, decimals: number): string {
  const converted = convertFromMeters(valueInMeters, unit);
  return `${converted.toFixed(precisionFor(converted, decimals))}${unit}`;
}

function convertSpeedFromMps(valueInMps: number): number {
  if (isImperial.value) {
    return valueInMps * Measure.of(1, meters).valueIn(feet);
  }
  return valueInMps;
}

export interface Units {
  unitSystem: Ref<UnitSystem>;
  distanceUnit: ComputedRef<DistanceUnit>;
  depthUnit: ComputedRef<DepthUnit>;
  isImperial: ComputedRef<boolean>;
  speedUnit: ComputedRef<string>;
  distanceLabel: ComputedRef<string>;
  depthLabel: ComputedRef<string>;
  formatDistance: (valueInMeters: number, decimals?: number) => string;
  formatDepth: (valueInMeters: number, decimals?: number) => string;
  formatSpeed: (valueInMps: number, decimals?: number) => string;
  distanceValue: (valueInMeters: number) => number;
  depthValue: (valueInMeters: number) => number;
  depthToMeters: (valueInDisplayUnit: number) => number;
}

export function useUnits(): Units {
  function formatDistance(valueInMeters: number, decimals = 2): string {
    return formatMeters(valueInMeters, distanceUnit.value, decimals);
  }

  function formatDepth(valueInMeters: number, decimals = 2): string {
    return formatMeters(valueInMeters, depthUnit.value, decimals);
  }

  function formatSpeed(valueInMps: number, decimals = 0): string {
    const converted = convertSpeedFromMps(valueInMps);
    return `${converted.toFixed(decimals)} ${speedUnit.value}`;
  }

  function distanceValue(valueInMeters: number): number {
    return convertFromMeters(valueInMeters, distanceUnit.value);
  }

  function depthValue(valueInMeters: number): number {
    return convertFromMeters(valueInMeters, depthUnit.value);
  }

  function depthToMeters(valueInDisplayUnit: number): number {
    return valueInDisplayUnit * DISTANCE_UNITS[depthUnit.value].metersPerUnit;
  }

  return {
    unitSystem,
    distanceUnit,
    depthUnit,
    isImperial,
    speedUnit,
    distanceLabel,
    depthLabel,
    formatDistance,
    formatDepth,
    formatSpeed,
    distanceValue,
    depthValue,
    depthToMeters,
  };
}

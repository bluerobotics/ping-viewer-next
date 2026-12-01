import type { Ref } from 'vue';
import { onMounted, onUnmounted, ref } from 'vue';
import type { DeviceStatus } from '@/ping-device/utils/device-status';

/** One entry of the service's device list. */
export interface DeviceInfo {
  slot: number;
  status: DeviceStatus;
  device_type: string;
  source: Record<string, unknown>;
  properties?: Record<string, unknown> | null;
}

export interface DeviceInfoResponse {
  DeviceInfo: DeviceInfo[];
}

export interface UseDeviceFetching {
  deviceInfo: Ref<DeviceInfoResponse>;
  fetchingError: Ref<string | null>;
  fetchDevices: () => Promise<boolean>;
  startPeriodicFetch: (interval?: number) => void;
  stopPeriodicFetch: () => void;
}

export function useDeviceFetching(serverUrl: string): UseDeviceFetching {
  const deviceInfo = ref<DeviceInfoResponse>({ DeviceInfo: [] });
  const fetchingError = ref<string | null>(null);
  let fetchInterval: ReturnType<typeof setInterval> | null = null;

  const fetchDevices = async (): Promise<boolean> => {
    try {
      const response = await fetch(`${serverUrl}/device_manager/List`, {
        mode: 'cors',
      });
      if (response.ok) {
        const data = (await response.json()) as DeviceInfoResponse;
        deviceInfo.value = data;
        fetchingError.value = null;
        return true;
      }
      fetchingError.value = 'Failed to fetch devices';
    } catch (err) {
      console.error(`Error connecting to ${serverUrl}:`, err);
      fetchingError.value = err instanceof Error ? err.message : String(err);
    }
    return false;
  };

  const startPeriodicFetch = (interval = 5000): void => {
    fetchDevices();
    fetchInterval = setInterval(fetchDevices, interval);
  };

  const stopPeriodicFetch = (): void => {
    if (fetchInterval) {
      clearInterval(fetchInterval);
      fetchInterval = null;
    }
  };

  onMounted(() => {
    startPeriodicFetch();
  });

  onUnmounted(() => {
    stopPeriodicFetch();
  });

  return {
    deviceInfo,
    fetchingError,
    fetchDevices,
    startPeriodicFetch,
    stopPeriodicFetch,
  };
}

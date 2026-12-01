/** The service reports a device status either as a plain variant name or with a reason attached. */
export type DeviceStatus = string | { Error: string };

export type DeviceStatusKind = 'Error' | 'Connected' | 'Available';

export function deviceStatusKind(status: DeviceStatus | null | undefined): string | null {
  if (status && typeof status === 'object' && 'Error' in status) {
    return 'Error';
  }
  return status ?? null;
}

export function deviceStatusReason(status: DeviceStatus | null | undefined): string | null {
  if (status && typeof status === 'object' && typeof status.Error === 'string') {
    return status.Error;
  }
  return null;
}

export function deviceStatusLabel(status: DeviceStatus | null | undefined): DeviceStatusKind {
  switch (deviceStatusKind(status)) {
    case 'ContinuousMode':
    case 'Running':
      return 'Connected';
    case 'Error':
      return 'Error';
    default:
      return 'Available';
  }
}

export function deviceStatusColor(
  status: DeviceStatus | null | undefined
): 'success' | 'error' | 'warning' {
  switch (deviceStatusKind(status)) {
    case 'ContinuousMode':
    case 'Running':
      return 'success';
    case 'Error':
      return 'error';
    default:
      return 'warning';
  }
}

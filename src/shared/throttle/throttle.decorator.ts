import { SetMetadata } from '@nestjs/common';

export const THROTTLE_KEY = 'throttle';

export interface ThrottleLimit {
  limit: number;
  ttl: number;
}

export interface DailyLimit extends ThrottleLimit {
  scope: string;
}

export interface ThrottleOptions {
  default: ThrottleLimit;
  daily?: DailyLimit;
  frontend?: ThrottleLimit;
  shared?: boolean;
  trustVisitorIp?: boolean;
}

export const Throttle = (options: ThrottleOptions) =>
  SetMetadata(THROTTLE_KEY, options);

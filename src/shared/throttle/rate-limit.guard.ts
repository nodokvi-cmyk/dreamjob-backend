import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { SharedRateCounter } from './shared-rate-counter.js';
import { THROTTLE_KEY } from './throttle.decorator.js';
import type { ThrottleLimit, ThrottleOptions } from './throttle.decorator.js';

interface Bucket {
  count: number;
  resetAt: number;
}

const DEFAULT_LIMIT: ThrottleLimit = { limit: 30, ttl: 60_000 };
const SWEEP_THRESHOLD = 10_000;
const SWEEP_INTERVAL_MS = 60_000;

interface ThrottledRequest {
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
}

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

function headerValue(
  headers: ThrottledRequest['headers'],
  name: string,
): string | undefined {
  const value = headers[name];
  return typeof value === 'string' ? value : undefined;
}

function tooManyRequests(): HttpException {
  return new HttpException('Too Many Requests', HttpStatus.TOO_MANY_REQUESTS);
}

function tooManyToday(): HttpException {
  return new HttpException(
    'Too many requests today, try again tomorrow',
    HttpStatus.TOO_MANY_REQUESTS,
  );
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, Bucket>();
  private readonly secretDigest: Buffer;
  private lastSweepAt = 0;

  constructor(
    private readonly reflector: Reflector,
    private readonly sharedCounter: SharedRateCounter,
    config: ConfigService,
  ) {
    this.secretDigest = digest(
      config.getOrThrow<string>('FRONTEND_SHARED_SECRET'),
    );
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.getAllAndOverride<
      ThrottleOptions | undefined
    >(THROTTLE_KEY, [context.getHandler(), context.getClass()]);
    const request = context.switchToHttp().getRequest<ThrottledRequest>();
    const frontendLimit =
      options?.frontend && this.isFromFrontend(request)
        ? options.frontend
        : undefined;
    const { limit, ttl } = frontendLimit ?? options?.default ?? DEFAULT_LIMIT;
    const now = Date.now();
    const ip = options?.trustVisitorIp
      ? this.visitorIp(request)
      : (request.ip ?? 'unknown');
    const caller = frontendLimit ? `frontend:${ip}` : ip;
    const key = `${caller}:${context.getClass().name}:${context.getHandler().name}`;

    if (
      this.buckets.size > SWEEP_THRESHOLD &&
      now - this.lastSweepAt > SWEEP_INTERVAL_MS
    ) {
      this.lastSweepAt = now;
      this.sweep(now);
    }

    const shared = options?.shared ?? false;
    if (!(await this.take(key, { limit, ttl }, shared, now, now + ttl))) {
      throw tooManyRequests();
    }

    const daily = options?.daily;
    if (daily) {
      const dailyKey = `${caller}:${daily.scope}`;
      const windowEnd = (Math.floor(now / daily.ttl) + 1) * daily.ttl;
      if (!(await this.take(dailyKey, daily, shared, now, windowEnd))) {
        throw tooManyToday();
      }
    }
    return true;
  }

  private async take(
    key: string,
    { limit, ttl }: ThrottleLimit,
    shared: boolean,
    now: number,
    resetAt: number,
  ): Promise<boolean> {
    if (!this.takeLocal(key, limit, now, resetAt)) return false;
    if (!shared) return true;

    const sharedCount = await this.sharedCounter.increment(key, ttl, now);
    return sharedCount === null || sharedCount <= limit;
  }

  private visitorIp(request: ThrottledRequest): string {
    const fallback = request.ip ?? 'unknown';
    const visitor = headerValue(request.headers, 'x-visitor-ip')?.trim();
    if (!visitor || isIP(visitor) === 0) {
      return fallback;
    }
    return this.isFromFrontend(request) ? visitor : fallback;
  }

  private isFromFrontend(request: ThrottledRequest): boolean {
    const secret = headerValue(request.headers, 'x-frontend-secret');
    return !!secret && timingSafeEqual(digest(secret), this.secretDigest);
  }

  private takeLocal(
    key: string,
    limit: number,
    now: number,
    resetAt: number,
  ): boolean {
    const bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt });
      return true;
    }

    if (bucket.count >= limit) {
      return false;
    }

    bucket.count += 1;
    return true;
  }

  private sweep(now: number): void {
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
  }
}

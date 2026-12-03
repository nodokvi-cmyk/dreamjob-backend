import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import { containsBrandName } from '../shared/validation/no-brand-name.js';

export interface GoogleIdentity {
  googleId: string;
  email: string;
  firstName: string;
  lastName: string;
}

const NAME_MAX_LENGTH = 64;
const EMAIL_MAX_LENGTH = 128;
const WARN_INTERVAL_MS = 60_000;

type WarningKind = 'clientId' | 'outage';
const FALLBACK_FIRST_NAME = 'User';

function firstFilled(...values: (string | undefined)[]): string | undefined {
  return values
    .map((value) => value?.trim())
    .find((value) => value && !containsBrandName(value));
}

@Injectable()
export class GoogleTokenVerifier {
  private readonly logger = new Logger(GoogleTokenVerifier.name);
  private readonly clientId: string;
  private readonly client: OAuth2Client;
  private readonly lastWarnAt = new Map<WarningKind, number>();

  constructor(config: ConfigService) {
    this.clientId = config.getOrThrow<string>('GOOGLE_CLIENT_ID');
    this.client = new OAuth2Client(this.clientId);
  }

  async verify(idToken: string): Promise<GoogleIdentity> {
    await this.assertGoogleReachable();
    const ticket = await this.client
      .verifyIdToken({ idToken, audience: this.clientId })
      .catch((error: unknown) => {
        if (
          error instanceof Error &&
          error.message.startsWith('Wrong recipient')
        ) {
          this.warn(
            'clientId',
            'Google token is for another client, check GOOGLE_CLIENT_ID',
          );
        }
        return null;
      });
    const payload = ticket?.getPayload();

    if (
      !payload?.email ||
      !payload.email_verified ||
      payload.email.length > EMAIL_MAX_LENGTH
    ) {
      throw new UnauthorizedException('Google sign-in failed');
    }

    const email = payload.email.toLowerCase();
    const firstName =
      firstFilled(payload.given_name, payload.name, email.split('@')[0]) ??
      FALLBACK_FIRST_NAME;

    return {
      googleId: payload.sub,
      email,
      firstName: firstName.slice(0, NAME_MAX_LENGTH),
      lastName: (firstFilled(payload.family_name) ?? '').slice(
        0,
        NAME_MAX_LENGTH,
      ),
    };
  }

  private async assertGoogleReachable(): Promise<void> {
    try {
      await this.client.getFederatedSignonCertsAsync();
    } catch (error: unknown) {
      this.warn(
        'outage',
        `Google certificates unavailable (${error instanceof Error ? error.name : 'UnknownError'})`,
      );
      throw new ServiceUnavailableException(
        'Google sign-in is unavailable, try again in a moment',
      );
    }
  }

  private warn(kind: WarningKind, message: string): void {
    const now = Date.now();
    if (now - (this.lastWarnAt.get(kind) ?? 0) < WARN_INTERVAL_MS) return;
    this.lastWarnAt.set(kind, now);
    this.logger.warn(message);
  }
}

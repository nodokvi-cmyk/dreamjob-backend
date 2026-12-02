import { registerDecorator, ValidationOptions } from 'class-validator';
import { BRAND } from '../../email/brand.js';

const squash = (text: string): string =>
  text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const BRAND_KEY = squash(BRAND.name);

export const containsBrandName = (text: string): boolean =>
  squash(text).includes(BRAND_KEY);

export const NoBrandName =
  (validationOptions?: ValidationOptions) =>
  (object: object, propertyName: string): void => {
    registerDecorator({
      name: 'noBrandName',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          return typeof value === 'string' && !containsBrandName(value);
        },
        defaultMessage(): string {
          return `${propertyName} must not contain ${BRAND.name}`;
        },
      },
    });
  };

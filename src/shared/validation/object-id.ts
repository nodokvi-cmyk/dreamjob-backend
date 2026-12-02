import { Matches, ValidationOptions } from 'class-validator';

export const OBJECT_ID_PATTERN = /^[0-9a-f]{24}$/i;

export const IsObjectId = (validationOptions?: ValidationOptions) =>
  Matches(OBJECT_ID_PATTERN, {
    message: '$property must be a mongodb id',
    ...validationOptions,
  });

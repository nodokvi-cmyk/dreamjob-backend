import { Transform } from 'class-transformer';
import { IsEmail } from 'class-validator';
import { trimLowercase } from '../transforms/string.transforms.js';
import { MaxTextLength } from './max-text-length.js';

export const AccountEmail =
  () =>
  (object: object, propertyName: string): void => {
    Transform(trimLowercase)(object, propertyName);
    IsEmail()(object, propertyName);
    MaxTextLength(128)(object, propertyName);
  };

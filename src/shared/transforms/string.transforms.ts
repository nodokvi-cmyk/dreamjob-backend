import { TransformFnParams } from 'class-transformer';

export const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

export const trimMultipartText = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.replace(/\r\n/g, '\n').trim() : value;

export const emptyToUndefined = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export const trimToUndefined = ({ value }: TransformFnParams): unknown => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export const trimEach = ({ value }: TransformFnParams): unknown =>
  Array.isArray(value)
    ? value.map((item: unknown) =>
        typeof item === 'string' ? item.trim() : item,
      )
    : value;

export const toTrimmedList = ({ value }: TransformFnParams): unknown => {
  const items: unknown = typeof value === 'string' ? [value] : value;
  if (!Array.isArray(items)) return items;

  return items.map((item: unknown) =>
    typeof item === 'string' ? item.trim() : item,
  );
};

export const toBoolean = ({ value }: TransformFnParams): unknown => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};

export const trimLowercase = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

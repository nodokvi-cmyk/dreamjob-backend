import { registerDecorator, ValidationOptions } from 'class-validator';

export const MaxTextLength =
  (max: number, validationOptions?: ValidationOptions) =>
  (object: object, propertyName: string): void => {
    registerDecorator({
      name: 'maxTextLength',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          return typeof value === 'string' && value.length <= max;
        },
        defaultMessage(): string {
          return `${propertyName} must be shorter than or equal to ${max} characters`;
        },
      },
    });
  };

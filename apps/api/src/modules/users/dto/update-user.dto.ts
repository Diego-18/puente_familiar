import { PartialType } from '@nestjs/swagger';
import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { CreateUserDto } from './create-user.dto';

@ValidatorConstraint({ name: 'atLeastOneField', async: false })
export class AtLeastOneFieldConstraint implements ValidatorConstraintInterface {
  validate(_value: unknown, args: ValidationArguments): boolean {
    // Con target ES2022 los campos declarados se emiten como propiedades propias
    // con valor undefined, por lo que Object.keys() no basta para detectar `{}`.
    return Object.values(args.object ?? {}).some((value) => value !== undefined);
  }

  defaultMessage(): string {
    return 'Debe enviar al menos un campo para actualizar';
  }
}

/**
 * `@Validate` es un decorador de propiedad: aplicarlo a una clase produce TS1238
 * y registra la restricción contra `Function`. Este decorador de clase registra
 * la misma restricción con `UpdateUserDto` como objetivo.
 */
export function ValidateNonEmptyBody(options?: ValidationOptions): ClassDecorator {
  return (target) =>
    registerDecorator({
      target,
      propertyName: 'body',
      name: 'atLeastOneField',
      options,
      validator: AtLeastOneFieldConstraint,
    });
}

/**
 * PATCH parcial. `whitelist + forbidNonWhitelisted` rechaza campos desconocidos y
 * el validador de clase rechaza el cuerpo `{}`.
 */
@ValidateNonEmptyBody({
  message: 'Debe enviar al menos un campo para actualizar',
})
export class UpdateUserDto extends PartialType(CreateUserDto, {
  // Omitir un campo es válido; enviarlo como `null` no.
  skipNullProperties: false,
}) {}

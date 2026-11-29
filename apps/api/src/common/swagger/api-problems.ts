import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';

const DESCRIPTIONS = {
  400: 'Identificador malformado',
  401: 'Sin sesión válida',
  403: 'Sesión válida sin permiso para esta acción',
  404: 'Recurso inexistente o fuera del alcance de la persona',
  409: 'Conflicto de negocio',
  422: 'Error de validación',
  503: 'Servicio no disponible temporalmente',
} as const;

/** Declara en Swagger los errores que el contrato asigna a la operación. */
export const ApiProblems = (...statuses: (keyof typeof DESCRIPTIONS)[]) =>
  applyDecorators(
    ...statuses.map((status) => ApiResponse({ status, description: DESCRIPTIONS[status] })),
  );

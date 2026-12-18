import {
  motorcycleProfileInputSchema,
  type MotorcycleProfileInput,
} from '@roadguard/shared';

export function validateMotorcycleCreate(payload: unknown) {
  const parsed = motorcycleProfileInputSchema.safeParse(payload);
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.flatten() };
  }
  const normalized = enrichSpecProvenance(parsed.data);
  return { success: true as const, data: normalized };
}

export function validateMotorcycleUpdate(payload: unknown) {
  const parsed = motorcycleProfileInputSchema.partial().safeParse(payload);
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.flatten() };
  }
  return { success: true as const, data: parsed.data };
}

/**
 * Ensures mechanical specs never masquerade as verified OEM specifications
 * when they are user-entered or missing.
 */
export function enrichSpecProvenance(
  input: MotorcycleProfileInput
): MotorcycleProfileInput {
  return {
    ...input,
    specSources: {
      engineCapacityCc:
        input.engineCapacityCc !== null ? 'user_entered' : 'unavailable',
      fuelType: input.fuelType !== 'Unknown' ? 'user_entered' : 'unavailable',
      absAvailable:
        input.absAvailable !== 'Unknown' ? 'user_entered' : 'unavailable',
      tractionControlAvailable:
        input.tractionControlAvailable !== 'Unknown'
          ? 'user_entered'
          : 'unavailable',
    },
  };
}

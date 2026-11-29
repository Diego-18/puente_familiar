import { RATE_DECIMALS } from './exchange-rates.types';

/** Aritmética entera sobre las tasas: con `float` habría error de redondeo (D4). */
const toUnits = (rate: string): bigint => {
  const [integer, fraction = ''] = rate.split('.');
  return BigInt(integer + fraction.padEnd(RATE_DECIMALS, '0'));
};

/** División de enteros positivos con redondeo al más cercano, medio hacia par. */
const divideHalfEven = (dividend: bigint, divisor: bigint): bigint => {
  const quotient = dividend / divisor;
  const twice = (dividend % divisor) * BigInt(2);
  const odd = quotient % BigInt(2) === BigInt(1);
  const roundUp = twice > divisor || (twice === divisor && odd);
  return roundUp ? quotient + BigInt(1) : quotient;
};

/** `A→B = monto × tasa(B) / tasa(A)`, con tasas de la base USD (D5). */
export const convertMinor = (amountMinor: number, fromRate: string, toRate: string): bigint =>
  divideHalfEven(BigInt(amountMinor) * toUnits(toRate), toUnits(fromRate));

export const effectiveRate = (fromRate: string, toRate: string): string => {
  const scale = BigInt(10) ** BigInt(RATE_DECIMALS);
  const units = divideHalfEven(toUnits(toRate) * scale, toUnits(fromRate));
  const fraction = (units % scale).toString().padStart(RATE_DECIMALS, '0');
  return `${units / scale}.${fraction}`;
};

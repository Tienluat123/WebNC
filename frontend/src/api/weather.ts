import Ajv from 'ajv';
import { toolSchemas } from '../../../backend/src/contracts/schemas.js';
import type { Weather } from '../../../backend/src/contracts/types';

const validateWeather = new Ajv({ format: 'full' }).compile(
  toolSchemas.get_weather.result,
);

export async function getWeather(
  date: string,
  signal?: AbortSignal,
): Promise<Weather> {
  const response = await fetch(`/weather?date=${encodeURIComponent(date)}`, {
    signal,
    cache: 'no-store',
  });
  let value: unknown;
  try {
    value = await response.json();
  } catch {
    throw new Error('Phản hồi thời tiết chưa đúng định dạng.');
  }
  if (!response.ok) {
    const detail = (value as { detail?: unknown })?.detail;
    throw new Error(
      typeof detail === 'string'
        ? detail
        : 'Không tải được thông tin thời tiết.',
    );
  }
  if (!validateWeather(value))
    throw new Error('Thông tin thời tiết chưa đúng định dạng.');
  return value as Weather;
}

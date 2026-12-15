import { writeFile } from 'node:fs/promises';
import { fetchWeatherSnapshot } from '../backend/src/data/weather.js';

const [flag, output] = process.argv.slice(2);
if (flag !== '--output' || !output) {
  console.error(
    'Usage: node scripts/fetch-weather.mjs --output <weather.json>',
  );
  process.exitCode = 1;
} else {
  try {
    const forecast = await fetchWeatherSnapshot();
    await writeFile(output, JSON.stringify(forecast, null, 2) + '\n');
    console.log(
      JSON.stringify({
        output,
        hours: forecast.hourly.length,
        forecastRetrievedAt: forecast.forecastIssuedAt,
        source: 'Open-Meteo',
        publicHolidays:
          'No holiday source supplied; this snapshot contains no holiday records.',
      }),
    );
  } catch {
    console.error(
      'Weather snapshot unavailable; no synthetic replacement was written.',
    );
    process.exitCode = 1;
  }
}

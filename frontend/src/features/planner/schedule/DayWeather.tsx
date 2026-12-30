import { useEffect, useState } from 'react';
import { getWeather } from '../../../api/weather';
import type { Weather } from '../../../../../backend/src/contracts/types';

function rainLabel(weather: Weather) {
  const maximum = Math.max(
    ...weather.hourly.map((hour) => hour.rainProbabilityPercent),
  );
  return maximum === 0
    ? 'Không có khả năng mưa'
    : `Khả năng mưa cao nhất ${maximum}%`;
}

export default function DayWeather({ date }: { date?: string }) {
  const [weather, setWeather] = useState<Weather | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();
    setWeather(null);
    setError(null);
    void getWeather(date, controller.signal)
      .then(setWeather)
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error
              ? cause.message
              : 'Không tải được thời tiết.',
          );
      });
    return () => controller.abort();
  }, [date]);

  if (!date || error) return null;
  if (!weather)
    return (
      <p className="day-weather" role="status">
        Đang tải thời tiết…
      </p>
    );
  return (
    <div className="day-weather" aria-label={`Thời tiết ngày ${date}`}>
      <span>☔ {rainLabel(weather)}</span>
      {weather.publicHolidays.length > 0 && (
        <span>
          🎉 {weather.publicHolidays.map((holiday) => holiday.name).join(', ')}
        </span>
      )}
    </div>
  );
}

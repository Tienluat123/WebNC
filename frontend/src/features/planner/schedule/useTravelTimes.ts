import { useEffect, useRef, useState } from 'react';
import { getTravelMinutes } from '../../../api/places';
import type { Plan } from '../../../api/plans';

/** Travel times come from the backend matrix, never distance estimates. */
export function useTravelTimes(day: Plan['days'][number] | undefined) {
  const cache = useRef(new Map<string, number>());
  const [results, setResults] = useState<Record<string, number | null>>({});
  const pairs =
    day?.stops.map((stop, index) => [
      index ? day.stops[index - 1].placeId : day.startPlaceId,
      stop.placeId,
    ]) ?? [];
  const key = JSON.stringify(pairs);
  useEffect(() => {
    const controller = new AbortController();
    const legs: string[][] = JSON.parse(key);
    const pending = [
      ...new Map(
        legs
          .filter(([from, to]) => from && to)
          .map((pair) => [JSON.stringify(pair), pair]),
      ).entries(),
    ];
    setResults(
      Object.fromEntries(
        pending
          .filter(([id]) => cache.current.has(id))
          .map(([id]) => [id, cache.current.get(id)]),
      ),
    );
    Promise.all(
      pending.map(async ([id, [from, to]]) => {
        if (cache.current.has(id)) return [id, cache.current.get(id)] as const;
        try {
          const minutes = await getTravelMinutes(from, to, controller.signal);
          cache.current.set(id, minutes);
          return [id, minutes] as const;
        } catch {
          return [id, null] as const;
        }
      }),
    ).then((values) => {
      if (!controller.signal.aborted) setResults(Object.fromEntries(values));
    });
    return () => controller.abort();
  }, [key]);
  return pairs.map((pair) => results[JSON.stringify(pair)]);
}

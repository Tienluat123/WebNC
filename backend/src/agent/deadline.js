import { modelMetrics } from '../observability/metrics.js';

/** Bound the whole run and every pending model/tool await with one deadline.
 * @param {any} options @param {(options: any) => Promise<any>} execute */
export async function withDeadline(options, execute) {
  const controller = new AbortController();
  const timeoutMs = Math.max(
    0,
    (options.limits?.timeoutMs ?? 90_000) -
      (options.initialState?.elapsedMs ?? 0),
  );
  const state = {
    status: 'limited',
    phase: 'candidate-review',
    candidates: [],
    plan: null,
    cost: null,
    validation: null,
    toolCalls: options.initialState?.toolCalls ?? 0,
    repairRounds: options.initialState?.repairRounds ?? 0,
    toolLog: [],
    warning: 'Agent stopped after the 90-second time limit.',
    stopReason: 'timeout',
  };
  const error = new Error('Agent deadline reached.');
  error.name = 'AgentTimeout';
  const timer = setTimeout(() => controller.abort(error), timeoutMs);
  async function bounded(operation) {
    controller.signal.throwIfAborted();
    let rejectOnAbort;
    const aborted = new Promise((_, reject) => {
      rejectOnAbort = () => reject(error);
      controller.signal.addEventListener('abort', rejectOnAbort, {
        once: true,
      });
    });
    try {
      return await Promise.race([Promise.resolve().then(operation), aborted]);
    } finally {
      controller.signal.removeEventListener('abort', rejectOnAbort);
    }
  }
  try {
    return await bounded(() =>
      execute({
        ...options,
        onProgress: (progress) => {
          Object.assign(state, progress);
          // The eval command keeps the calls made before a provider error.
          options.onProgress?.(progress);
        },
        model: {
          generate: async (request) => {
            const clock = options.clock || Date.now;
            const started = options.observe ? clock() : 0;
            let response;
            let failure;
            try {
              response = await bounded(() =>
                options.model.generate({
                  ...request,
                  signal: controller.signal,
                }),
              );
              return response;
            } catch (cause) {
              failure = cause;
              throw cause;
            } finally {
              if (options.observe)
                options.observe(
                  'model_call',
                  modelMetrics(
                    options.model.model,
                    response,
                    failure,
                    Math.max(0, clock() - started),
                    controller.signal.aborted,
                  ),
                );
            }
          },
        },
        tools: Object.fromEntries(
          Object.entries(options.tools).map(([name, tool]) => [
            name,
            (args) => bounded(() => tool(args)),
          ]),
        ),
      }),
    );
  } catch (cause) {
    if (cause !== error) throw cause;
    return structuredClone(state);
  } finally {
    clearTimeout(timer);
  }
}

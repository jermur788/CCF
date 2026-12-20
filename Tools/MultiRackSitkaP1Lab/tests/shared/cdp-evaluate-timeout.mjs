// Per-call time limit for DevTools evaluations. A page evaluation that never settles (a hung promise, a busy page, a socket
// that dropped its reply) used to stall a driver until the outer `timeout` killed the whole run with no hint of which
// step hung. Every CDP connection that runs page code sends Runtime.evaluate / callFunctionOn / awaitPromise through
// boundedCdpCall(), so such a call now fails after its own limit with the method and the start of the expression.
//
// Default limit: CDP_EVALUATE_TIMEOUT_MS (milliseconds) or 45 s. A caller can pass a shorter or longer limit per call.

export const EVALUATE_METHODS = Object.freeze(['Runtime.evaluate', 'Runtime.callFunctionOn', 'Runtime.awaitPromise']);

export function defaultEvaluateTimeoutMs() {
  const fromEnv = Number(process.env.CDP_EVALUATE_TIMEOUT_MS);
  return Number.isFinite(fromEnv) && fromEnv > 0 ? fromEnv : 45000;
}

export function isEvaluateMethod(method) {
  return EVALUATE_METHODS.includes(method);
}

function describe(method, params) {
  const source = params?.expression ?? params?.functionDeclaration ?? params?.promiseObjectId ?? '';
  const oneLine = String(source).replace(/\s+/g, ' ').trim();
  return method + (oneLine ? ' `' + (oneLine.length > 140 ? oneLine.slice(0, 140) + '…' : oneLine) + '`' : '');
}

// Races `call` (the pending CDP reply) against the limit. On expiry it calls onTimeout() (the connection drops its
// pending entry so a late reply is ignored) and rejects with a message naming the call. Non-evaluate methods pass through.
export function boundedCdpCall(method, params, call, { timeoutMs, onTimeout } = {}) {
  if (!isEvaluateMethod(method)) return call;
  const limit = timeoutMs ?? defaultEvaluateTimeoutMs();
  let timer;
  const expired = new Promise((_, reject) => {
    timer = setTimeout(() => {
      try { onTimeout?.(); } catch { /* the reply is abandoned either way */ }
      reject(new Error(`CDP evaluate timed out after ${limit} ms: ${describe(method, params)}`));
    }, limit);
  });
  return Promise.race([call, expired]).finally(() => clearTimeout(timer));
}

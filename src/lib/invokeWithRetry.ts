import { supabase } from "@/integrations/supabase/client";

type InvokeOptions = {
  body?: unknown;
};

type RetryOptions = {
  retries?: number;
  initialDelayMs?: number;
};

const isRetryableInvokeError = (err: unknown) => {
  const anyErr = err as { name?: string; message?: string } | null;
  const name = anyErr?.name ?? "";
  const message = anyErr?.message ?? "";

  // Typical transient failures seen in previews / network hiccups
  return (
    name === "FunctionsFetchError" ||
    message.includes("Failed to fetch") ||
    message.includes("Failed to send a request") ||
    message.includes("NetworkError")
  );
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function invokeFunctionWithRetry<T = any>(
  functionName: string,
  options: InvokeOptions,
  retryOptions: RetryOptions = {}
): Promise<T> {
  const { retries = 2, initialDelayMs = 500 } = retryOptions;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const { data, error } = await supabase.functions.invoke(functionName, options);

    if (!error) return data as T;

    lastError = error;
    if (attempt >= retries || !isRetryableInvokeError(error)) {
      throw error;
    }

    // exponential-ish backoff
    const delay = initialDelayMs * Math.pow(2, attempt);
    await sleep(delay);
  }

  throw lastError;
}

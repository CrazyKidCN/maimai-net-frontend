import {
  createStartHandler,
  defaultStreamHandler,
} from "@tanstack/react-start/server";
import type { Register } from "@tanstack/react-router";
import type { RequestHandler } from "@tanstack/react-start/server";
import {
  mapSsrFallbackToClientError,
  requestForHtmlSsr,
} from "@/lib/ssr-client-errors";

const handleStart = createStartHandler(defaultStreamHandler);

export type ServerEntry = { fetch: RequestHandler<Register> };

const fetch: RequestHandler<Register> = async (request, opts) => {
  const response = await handleStart(requestForHtmlSsr(request), opts);
  return mapSsrFallbackToClientError(request, response);
};

export function createServerEntry(entry: ServerEntry): ServerEntry {
  return {
    async fetch(...args) {
      return await entry.fetch(...args);
    },
  };
}

export default createServerEntry({ fetch });

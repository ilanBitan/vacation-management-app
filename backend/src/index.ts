import "reflect-metadata";
import {
  Context,
  LambdaEvent,
  loadEnv,
  startDevServer,
} from "commoneventframework";
import { validateStartupEnvironment } from "./config/env.js";
import { mapErrorResponse } from "./errors/errorResponse.js";
import { unauthorizedResponse } from "./auth/unauthorizedResponse.js";

export type HandlerResponse = {
  statusCode: number;
  body: string;
};

const envReady = loadEnv();
validateStartupEnvironment();

export async function handler(
  event: LambdaEvent,
  context: Context,
): Promise<HandlerResponse> {
  try {
    void event;
    void context;
    await envReady;
    return unauthorizedResponse();
  } catch (error) {
    return mapErrorResponse(error);
  }
}

if (process.argv.includes("--local")) {
  startDevServer(handler);
}

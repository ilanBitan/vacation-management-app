import "reflect-metadata";
import { loadEnv, startDevServer } from "commoneventframework";
import type {
  APIGatewayProxyStructuredResultV2,
  LambdaEvent,
} from "commoneventframework";
import { validateStartupEnvironment } from "./config/env.js";
import { mapErrorResponse } from "./errors/errorResponse.js";
import { processRequest } from "./auth/requestPipeline.js";
import "./generated/HandlerRegistry.js";

const envReady = loadEnv();
validateStartupEnvironment();

export async function handler(
  event: LambdaEvent,
): Promise<APIGatewayProxyStructuredResultV2> {
  try {
    await envReady;
    return await processRequest(event);
  } catch (error) {
    return mapErrorResponse(error);
  }
}

if (process.argv.includes("--local")) {
  startDevServer(handler);
}

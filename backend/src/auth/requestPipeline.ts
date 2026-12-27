import {
  buildCommonEvent,
  getRouteConfig,
  Response,
  resolveHandlerRef,
} from "commoneventframework";
import type { APIGatewayProxyStructuredResultV2 } from "commoneventframework";
import type { LambdaEvent } from "commoneventframework";
import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { authenticateRequest } from "./authenticate.js";
import { assertCsrfHeader } from "./csrf.js";
import { requireRole } from "./requireRole.js";
import type { User, UserRole } from "../entities/User.js";
import { AppError } from "../errors/AppError.js";

type RouteFunction = (
  input: unknown,
  event: CommonEvent,
  user?: User,
) => object | Promise<object>;

type Access = "public" | "authenticated" | UserRole;

// Every route in root.yaml must be listed here. An unlisted route never runs.
export const routeAccess = new Map<string, Access>([
  ["handlers/auth#login", "public"],
  ["handlers/auth#logout", "public"],
  ["handlers/auth#me", "authenticated"],
  ["handlers/requests#create", "REQUESTER"],
  ["handlers/requests#mine", "REQUESTER"],
  ["handlers/requests#update", "REQUESTER"],
  ["handlers/requests#cancel", "REQUESTER"],
  ["handlers/requests#list", "VALIDATOR"],
  ["handlers/requests#approve", "VALIDATOR"],
  ["handlers/requests#reject", "VALIDATOR"],
  ["handlers/requests#history", "authenticated"],
  ["handlers/requests#ics", "authenticated"],
  ["handlers/users#list", "VALIDATOR"],
  ["handlers/calendar#show", "authenticated"],
  ["handlers/notifications#list", "authenticated"],
  ["handlers/notifications#read", "authenticated"],
  ["handlers/notifications#readAll", "authenticated"],
  ["handlers/capacity#show", "REQUESTER"],
  ["handlers/capacity#forRequest", "VALIDATOR"],
  ["handlers/balance#show", "REQUESTER"],
  ["handlers/balance#cost", "REQUESTER"],
  ["handlers/balance#forRequest", "VALIDATOR"],
]);
// Built into CEF, so they are not in root.yaml. Its other built-ins stay hidden.
const documentationPaths = new Set(["/doc", "/doc/spec"]);

function rootYamlPath(): string {
  const besideBundle = resolve(__dirname, "root.yaml");
  return existsSync(besideBundle)
    ? besideBundle
    : resolve(__dirname, "../root.yaml");
}

function isApiResponse(
  value: unknown,
): value is APIGatewayProxyStructuredResultV2 {
  return (
    typeof value === "object" &&
    value !== null &&
    "statusCode" in value &&
    typeof value.statusCode === "number"
  );
}

function getHandler(ref: string): RouteFunction {
  const handler = resolveHandlerRef(ref);
  if (!handler) {
    throw new AppError(500, "HANDLER_NOT_FOUND", "Route handler not found");
  }
  return handler as RouteFunction;
}

export async function processRequest(
  event: LambdaEvent,
): Promise<APIGatewayProxyStructuredResultV2> {
  const commonEvent = buildCommonEvent(event, rootYamlPath());

  assertCsrfHeader(commonEvent);

  const routeConfig = getRouteConfig(commonEvent);
  const access = documentationPaths.has(commonEvent.path)
    ? "authenticated"
    : routeAccess.get(routeConfig?.handler ?? "");

  // Anything not declared public needs a login, including unknown paths.
  const user =
    access === "public" ? undefined : await authenticateRequest(commonEvent);

  if (!routeConfig?.handler || !access) {
    throw new AppError(404, "NOT_FOUND", "Route not found");
  }

  // Checked before parsing, so a wrong role gets 403 whatever it sends.
  if (user && access !== "authenticated" && access !== "public") {
    requireRole(user, access);
  }

  const parser = routeConfig.inputParser
    ? getHandler(routeConfig.inputParser)
    : undefined;
  const input = parser ? await parser(commonEvent, commonEvent, user) : {};
  if (input instanceof Response || isApiResponse(input)) {
    return input;
  }

  const result = await getHandler(routeConfig.handler)(
    input,
    commonEvent,
    user,
  );
  if (isApiResponse(result)) {
    return result;
  }
  if (typeof result !== "object" || result === null) {
    throw new Error("Route handler returned an invalid response");
  }
  return new Response(200, result);
}

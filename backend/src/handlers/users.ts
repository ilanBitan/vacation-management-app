import { Response } from "commoneventframework";
import { listRequesters } from "../services/userService.js";

export async function list(): Promise<Response> {
  return new Response(200, { users: await listRequesters() });
}

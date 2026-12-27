import type { Role } from "@/api/types";

export function homeFor(role: Role): { name: string } {
  return { name: role === "VALIDATOR" ? "review" : "my-requests" };
}

// The redirect comes from the URL, so anyone can write it. Only a path inside
// this app is accepted: "//host" and "/\host" would leave the site.
export function safeRedirect(value: unknown): string | undefined {
  const isInternal =
    typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !/[\\\t\r\n]/.test(value) &&
    !value.startsWith("/login");
  return isInternal ? value : undefined;
}

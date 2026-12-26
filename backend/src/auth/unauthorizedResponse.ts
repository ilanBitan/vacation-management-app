export type UnauthorizedResponse = {
  statusCode: number;
  body: string;
};

export function unauthorizedResponse(): UnauthorizedResponse {
  return {
    statusCode: 401,
    body: JSON.stringify({
      error: {
        code: "UNAUTHORIZED",
        message: "Not logged in",
      },
    }),
  };
}

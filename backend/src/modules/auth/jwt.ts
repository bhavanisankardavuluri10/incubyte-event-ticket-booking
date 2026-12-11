import jwt, { type JwtPayload, type SignOptions } from "jsonwebtoken";

export type AccessTokenClaims = JwtPayload & {
  sub: string;
  role: "user" | "admin" | "staff";
};

export type AccessTokenOptions = {
  secret: string;
  expiresIn: string;
};

export function signAccessToken(
  claims: Pick<AccessTokenClaims, "sub" | "role">,
  options: AccessTokenOptions,
): string {
  const signOptions: SignOptions = {
    algorithm: "HS256",
    expiresIn: options.expiresIn as NonNullable<SignOptions["expiresIn"]>,
  };

  return jwt.sign(claims, options.secret, signOptions);
}

export function verifyAccessToken(
  token: string,
  secret: string,
): AccessTokenClaims {
  const payload = jwt.verify(token, secret, {
    algorithms: ["HS256"],
  });

  if (
    typeof payload !== "object" ||
    typeof payload.sub !== "string" ||
    (payload.role !== "user" &&
      payload.role !== "admin" &&
      payload.role !== "staff")
  ) {
    throw new Error("Invalid access token claims.");
  }

  return payload as AccessTokenClaims;
}

type Environment = Record<string, string | undefined>;

function readRequired(name: string, env: Environment): string {
  const value = env[name]?.trim();
  if (!value)
    throw new Error(`Missing required server environment variable: ${name}`);
  return value;
}

export function readAmapSecurityJsCode(env: Environment = process.env): string {
  return readRequired("AMAP_SECURITY_JSCODE", env);
}

export function readAmapWebServiceKey(env: Environment = process.env): string {
  return readRequired("AMAP_WEB_SERVICE_KEY", env);
}

export function hasAmapSecurityJsCode(env: Environment = process.env): boolean {
  return Boolean(env.AMAP_SECURITY_JSCODE?.trim());
}

export function hasAmapWebServiceKey(env: Environment = process.env): boolean {
  return Boolean(env.AMAP_WEB_SERVICE_KEY?.trim());
}

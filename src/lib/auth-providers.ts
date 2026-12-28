export interface EnabledOAuthProviders {
  google: boolean;
  github: boolean;
}

export function getEnabledOAuthProviders(): EnabledOAuthProviders {
  return {
    google: Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET),
    github: Boolean(process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET),
  };
}

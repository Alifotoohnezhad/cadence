import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { cookies } from "next/headers";
import { loginSchema } from "@/features/auth/validations/auth.schema";
import {
  ensureDemoWorkspace,
  upsertOAuthUser,
  verifyUserCredentials,
} from "@/features/auth/services/auth.service";
import { fetchGitHubPrimaryVerifiedEmail, getOAuthProviderStatus } from "@/lib/auth/oauth-helpers";
import { verifyAccessToken } from "@/lib/auth/tokens";
import { logger } from "@/lib/logger";

export const OAUTH_LINK_COOKIE = "cadence_oauth_link_token";

const isProduction = process.env.NODE_ENV === "production";
const isLocalHttp =
  (process.env.AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("http://localhost") ||
  (process.env.AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("http://127.0.0.1");

const providerStatus = getOAuthProviderStatus();

/**
 * Auth.js (NextAuth v5) configuration supporting:
 * 1. Google OAuth (with verified-email guard & account linking)
 * 2. GitHub OAuth (with `user:email` private-email resolution & account linking)
 * 3. Email + Password Credentials (MongoDB + bcryptjs)
 * 4. One-Click Portfolio Demo Workspace login
 *
 * Host Trust Policy:
 * - Preserves `AUTH_TRUST_HOST=true` for local `npm run start`.
 * - Production never trusts arbitrary Host headers unless explicitly configured.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: process.env.AUTH_TRUST_HOST === "true" || !isProduction,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  useSecureCookies: isProduction && !isLocalHttp,
  cookies: {
    sessionToken: {
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isProduction && !isLocalHttp,
      },
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
    ...(providerStatus.google
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID!,
            clientSecret: process.env.AUTH_GOOGLE_SECRET!,
            checks: ["pkce", "state"],
            authorization: {
              params: {
                prompt: "select_account",
                access_type: "offline",
                response_type: "code",
              },
            },
          }),
        ]
      : []),
    ...(providerStatus.github
      ? [
          GitHub({
            clientId: process.env.AUTH_GITHUB_ID!,
            clientSecret: process.env.AUTH_GITHUB_SECRET!,
            checks: ["pkce", "state"],
            authorization: {
              params: {
                scope: "read:user user:email",
              },
            },
          }),
        ]
      : []),
    Credentials({
      id: "credentials",
      name: "Email & Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = loginSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;
        return verifyUserCredentials(parsed.data.email, parsed.data.password);
      },
    }),
    Credentials({
      id: "demo",
      name: "Demo Workspace",
      credentials: {},
      async authorize() {
        const { user } = await ensureDemoWorkspace();
        return user;
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account && (account.provider === "google" || account.provider === "github")) {
        const provider = account.provider;
        let resolvedEmail = user.email?.toLowerCase().trim() || "";
        let emailVerified = false;

        if (provider === "google") {
          emailVerified = Boolean(
            profile && "email_verified" in profile && profile.email_verified === true
          );
        } else if (provider === "github") {
          // Always verify GitHub email via `/user/emails` when access_token is available
          // (handles private GitHub emails seamlessly AND confirms verification status!)
          if (account.access_token) {
            const ghEmail = await fetchGitHubPrimaryVerifiedEmail(account.access_token);
            if (ghEmail) {
              resolvedEmail = ghEmail.email;
              emailVerified = ghEmail.verified;
            }
          }
        }

        if (!resolvedEmail) {
          logger.warn({ provider }, "OAuth login rejected: no email returned");
          return "/login?error=OAuthEmailRequired";
        }

        // Check if this OAuth flow was explicitly initiated for linking from authenticated Settings
        let linkToUserId: string | null = null;
        try {
          const cookieStore = await cookies();
          const linkToken = cookieStore.get(OAUTH_LINK_COOKIE)?.value;
          if (linkToken) {
            const verified = await verifyAccessToken(linkToken);
            if (verified.ok) {
              linkToUserId = verified.payload.sub;
            }
            cookieStore.delete(OAUTH_LINK_COOKIE);
          }
        } catch {
          // Ignore cookie context issues outside request scope
        }

        try {
          const dbUser = await upsertOAuthUser({
            provider,
            providerAccountId: account.providerAccountId,
            email: resolvedEmail,
            emailVerified,
            name: user.name,
            image: user.image,
            linkToUserId,
          });
          user.id = dbUser.id;
          user.email = dbUser.email;
          user.name = dbUser.name;
          return true;
        } catch (err) {
          logger.warn({ err, provider }, "OAuth sign-in / linking rejected");
          const code =
            typeof err === "object" && err !== null && "code" in err
              ? String((err as { code?: unknown }).code)
              : "OAuthFailed";
          return `/login?error=${encodeURIComponent(code)}`;
        }
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        token.userId = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && typeof token.userId === "string") {
        session.user.id = token.userId;
      }
      return session;
    },
    async redirect({ url, baseUrl }) {
      // Prevent open redirects: only allow relative internal paths or exact same-origin URLs
      if (url.startsWith("/") && !url.startsWith("//")) {
        return `${baseUrl}${url}`;
      }
      try {
        const parsed = new URL(url);
        if (parsed.origin === baseUrl) {
          return parsed.toString();
        }
      } catch {
        // Fall through to safe default
      }
      return baseUrl;
    },
  },
});

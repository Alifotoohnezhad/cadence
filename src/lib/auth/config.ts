import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { loginSchema } from "@/features/auth/validations/auth.schema";
import {
  ensureDemoWorkspace,
  upsertOAuthUser,
  verifyUserCredentials,
} from "@/features/auth/services/auth.service";

const isProduction = process.env.NODE_ENV === "production";
const isLocalHttp =
  (process.env.AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("http://localhost") ||
  (process.env.AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("http://127.0.0.1");

/**
 * Auth.js (NextAuth v5) configuration supporting:
 * 1. Google OAuth
 * 2. GitHub OAuth
 * 3. Email + Password Credentials (MongoDB + bcryptjs)
 * 4. One-Click Portfolio Demo Workspace login
 *
 * Host Trust Policy:
 * - Local development / explicit local `npm run start` uses `AUTH_TRUST_HOST=true`.
 * - Production NEVER trusts arbitrary Host headers unless explicitly configured
 *   behind a trusted reverse proxy with `AUTH_TRUST_HOST=true` + canonical `AUTH_URL`.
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
  },
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID ?? "",
      clientSecret: process.env.AUTH_GOOGLE_SECRET ?? "",
    }),
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID ?? "",
      clientSecret: process.env.AUTH_GITHUB_SECRET ?? "",
    }),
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
    async signIn({ user, account }) {
      if (account && (account.provider === "google" || account.provider === "github")) {
        if (!user.email) return false;
        const dbUser = await upsertOAuthUser({
          email: user.email,
          name: user.name,
          image: user.image,
        });
        user.id = dbUser.id;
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

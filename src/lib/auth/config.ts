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

/**
 * Auth.js (NextAuth v5) configuration supporting:
 * 1. Google OAuth
 * 2. GitHub OAuth
 * 3. Email + Password Credentials (MongoDB + bcryptjs)
 * 4. One-Click Portfolio Demo Workspace login
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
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
  },
});

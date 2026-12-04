import { NextFunction, Request, Response } from "express";
import { supabaseAdmin } from "./supabase.js";

export type AppRole = "customer" | "employee" | "admin";

declare global {
  namespace Express {
    interface Request {
      authUser?: {
        id: string;
        email: string;
        role: AppRole;
      };
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authorization = req.header("authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!token) {
    res.status(401).json({ error: "Sign in to continue." });
    return;
  }

  try {
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !user || !user.email) {
      res.status(401).json({ error: "Your session is invalid or expired. Please sign in again." });
      return;
    }

    const initialAdminEmail = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
    const isInitialAdmin = !!initialAdminEmail && user.email.toLowerCase() === initialAdminEmail;
    const { data: existingProfile, error: readError } = await supabaseAdmin
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (readError) throw readError;

    let role = existingProfile?.role as AppRole | undefined;
    if (isInitialAdmin) {
      const { error: promoteError } = await supabaseAdmin
        .from("profiles")
        .upsert({ id: user.id, email: user.email, role: "admin" }, { onConflict: "id" });
      if (promoteError) throw promoteError;
      role = "admin";
    } else if (!existingProfile) {
      const { data: createdProfile, error: createError } = await supabaseAdmin
        .from("profiles")
        .insert({ id: user.id, email: user.email })
        .select("role")
        .single();
      if (createError) throw createError;
      role = createdProfile.role as AppRole;
    }

    if (!role) {
      throw new Error("The authenticated user has no application role.");
    }

    req.authUser = {
      id: user.id,
      email: user.email,
      role
    };
    next();
  } catch (error) {
    next(error);
  }
}

export function requireEmployee(req: Request, res: Response, next: NextFunction) {
  if (req.authUser?.role !== "employee" && req.authUser?.role !== "admin") {
    res.status(403).json({ error: "Employee access is required." });
    return;
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.authUser?.role !== "admin") {
    res.status(403).json({ error: "Administrator access is required." });
    return;
  }
  next();
}

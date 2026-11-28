"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

// Remember-me enforcement, headless.
//
// /login writes two markers when it signs a user in:
//   - localStorage `watkit.rememberOff` = "1"  → the user chose NOT
//     to be remembered on this device.
//   - sessionStorage `watkit.sessionAlive` = "1" → this browser
//     session started with an authenticated tab.
//
// sessionStorage dies when the browser closes; localStorage does not.
// So on any later mount, "rememberOff set but no sessionAlive marker"
// can only mean the browser was closed and reopened — exactly the
// moment "remember me = off" must sign the user out. We clear the
// flag and drop the local session; the dashboard shell then bounces
// to /login through its existing unauthenticated redirect.
//
// Checked remember-me simply removes the flag, and the persistent
// Supabase session keeps doing what it already does.

const REMEMBER_OFF_KEY = "watkit.rememberOff";
const SESSION_ALIVE_KEY = "watkit.sessionAlive";

export function markSessionForRemember(remember: boolean) {
  try {
    if (remember) {
      localStorage.removeItem(REMEMBER_OFF_KEY);
    } else {
      localStorage.setItem(REMEMBER_OFF_KEY, "1");
    }
    sessionStorage.setItem(SESSION_ALIVE_KEY, "1");
  } catch {
    // Storage can be unavailable (private mode); the session then
    // simply behaves as remembered rather than failing sign-in.
  }
}

export function RememberGuard() {
  useEffect(() => {
    let off: string | null = null;
    let alive: string | null = null;
    try {
      off = localStorage.getItem(REMEMBER_OFF_KEY);
      alive = sessionStorage.getItem(SESSION_ALIVE_KEY);
    } catch {
      return;
    }
    if (off === "1" && !alive) {
      localStorage.removeItem(REMEMBER_OFF_KEY);
      const supabase = createClient();
      void supabase.auth.signOut({ scope: "local" });
    }
  }, []);
  return null;
}

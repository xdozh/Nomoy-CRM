import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const CARD_DOMAIN = process.env.NEXT_PUBLIC_CARD_DOMAIN || "nomoy.co";
const RESERVED = new Set(["app", "www", "api", "admin", "mail", "crm"]);
const PUBLIC_PATHS = ["/login", "/c/", "/api/card", "/api/cron", "/manifest.webmanifest", "/sw.js", "/icons", "/icon.png", "/auth"];

export async function proxy(request: NextRequest) {
  const url = request.nextUrl;
  const host = (request.headers.get("host") || "").split(":")[0]!.toLowerCase();

  // shourya.nomoy.co → /c/shourya (public digital card)
  if (host.endsWith(`.${CARD_DOMAIN}`)) {
    const sub = host.slice(0, -(CARD_DOMAIN.length + 1));
    if (sub && !sub.includes(".") && !RESERVED.has(sub)) {
      const rest = url.pathname === "/" ? "" : url.pathname;
      if (!rest.startsWith("/_next") && !rest.startsWith("/api/card")) {
        const target = url.clone();
        target.pathname = `/c/${sub}${rest}`;
        return NextResponse.rewrite(target);
      }
      return NextResponse.next();
    }
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );
  const { data: { user } } = await supabase.auth.getUser();

  const isPublic = PUBLIC_PATHS.some((p) => url.pathname.startsWith(p));
  if (!user && !isPublic) {
    if (url.pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    }
    const login = url.clone();
    login.pathname = "/login";
    login.search = "";
    return NextResponse.redirect(login);
  }
  if (user && url.pathname === "/login") {
    const home = url.clone();
    home.pathname = "/";
    home.search = "";
    return NextResponse.redirect(home);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};

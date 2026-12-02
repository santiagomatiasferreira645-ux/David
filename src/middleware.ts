import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseConfigurado } from "@/lib/supabase/config";
import { ENCABEZADO_SIN_PRECIOS, RUTAS_CON_PRECIOS } from "@/lib/permisos-base";

const PUBLICAS = ["/login", "/auth", "/configurar"];

export async function middleware(request: NextRequest) {
  const ruta = request.nextUrl.pathname;
  if (!supabaseConfigurado) {
    return ruta.startsWith("/configurar") ? NextResponse.next() : NextResponse.redirect(new URL("/configurar", request.url));
  }

  let respuesta = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        respuesta = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user && !PUBLICAS.some((p) => ruta.startsWith(p))) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Usuarios sin precios: no entran a Presupuestos ni a Cargar precio, y las páginas leen las vistas sin precios.
  if (user) {
    const { data: sinPrecios } = await supabase.rpc("es_sin_precios");
    if (sinPrecios === true) {
      if (RUTAS_CON_PRECIOS.some((p) => ruta === p || ruta.startsWith(p + "/"))) {
        return ruta.startsWith("/api/")
          ? NextResponse.json({ error: "No tenés permiso para ver precios." }, { status: 403 })
          : NextResponse.redirect(new URL("/", request.url));
      }
      const encabezados = new Headers(request.headers);
      encabezados.set(ENCABEZADO_SIN_PRECIOS, "1");
      const conPermiso = NextResponse.next({ request: { headers: encabezados } });
      respuesta.cookies.getAll().forEach((c) => conPermiso.cookies.set(c));
      respuesta = conPermiso;
    }
  }
  return respuesta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icono|apple-touch-icon|marca-agua.png|logos/).*)"],
};

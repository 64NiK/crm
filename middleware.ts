import { withAuth } from "next-auth/middleware";
export default withAuth({ pages: { signIn: "/login" } });
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/clients/:path*",
    "/tasks/:path*",
    "/activity/:path*",
    "/team/:path*",
    "/settings/:path*",
    "/inventory/:path*",
    "/reports/:path*",
  ],
};

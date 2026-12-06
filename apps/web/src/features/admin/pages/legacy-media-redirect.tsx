import { Navigate, useLocation } from "react-router";

export function LegacyMediaRedirect() {
  const { pathname, search } = useLocation();
  const [, , section, ...rest] = pathname.split("/");
  const query = new URLSearchParams(search);
  const tail = rest.join("/");
  if (section === "imports")
    return <Navigate replace to={`/admin/media/imports${tail ? `/${tail}` : ""}${search}`} />;
  query.set("type", section === "series" ? "SERIES" : "MOVIE");
  let path = "/admin/media";
  if (tail === "new") path += "/upload";
  else if (tail === "import") path += "/import";
  else if (rest[1] === "uploads") {
    path += "/upload";
    query.set("media", rest[0]);
  } else if (tail) path += `/${tail}`;
  return <Navigate replace to={`${path}?${query.toString()}`} />;
}

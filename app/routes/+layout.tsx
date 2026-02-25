"use helix";

export default function Layout() {
  return (
    <html>
      <head>
        <meta charSet="utf-8" />
        <title>Helix App</title>
      </head>
      <body>
        <Outlet />
      </body>
    </html>
  );
}

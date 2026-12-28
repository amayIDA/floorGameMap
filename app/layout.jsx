import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./style.css";
export const metadata = { title: "Floorplay | Football" };
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

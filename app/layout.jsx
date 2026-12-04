import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

export const metadata = {
  title: "Nikon Zf Studio",
  description: "全屏体验 Nikon Z f 和 NIKKOR Z 40mm f/2 SE 的实时 3D 模型、机身操控与模拟拍摄。",
};

export default function Layout({ children }) {
  return (
    <html lang="zh-CN">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}

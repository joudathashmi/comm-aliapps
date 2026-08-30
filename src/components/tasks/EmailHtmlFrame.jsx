import React, { useRef, useState, useEffect } from "react";

export default function EmailHtmlFrame({ html }) {
  const iframeRef = useRef(null);
  const [height, setHeight] = useState(400);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const adjustHeight = () => {
      try {
        const doc = iframe.contentDocument || iframe.contentWindow?.document;
        if (doc) {
          const h = Math.max(
            doc.body?.scrollHeight || 0,
            doc.documentElement?.scrollHeight || 0
          );
          if (h > 0) setHeight(h + 10);
          // فتح جميع الروابط في تبويب جديد
          doc.querySelectorAll("a[href]").forEach((a) => {
            a.setAttribute("target", "_blank");
            a.setAttribute("rel", "noopener noreferrer");
          });
        }
      } catch {}
    };
    iframe.addEventListener("load", adjustHeight);
    const timer = setTimeout(adjustHeight, 500);
    return () => {
      clearTimeout(timer);
      iframe.removeEventListener("load", adjustHeight);
    };
  }, [html]);

  return (
    <iframe
      ref={iframeRef}
      srcDoc={html}
      className="w-full border-0 rounded-lg"
      style={{ height: `${height}px`, minHeight: "200px", backgroundColor: "#fff" }}
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      dir="auto"
      title="محتوى الرسالة"
    />
  );
}
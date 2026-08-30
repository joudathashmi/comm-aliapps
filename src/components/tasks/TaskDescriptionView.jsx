import React from "react";
import { htmlToPlainText } from "@/components/utils/htmlToText";

export default function TaskDescriptionView({ description }) {
  const text = htmlToPlainText(description);
  return (
    <div
      className="text-gray-700 bg-gray-50 p-4 rounded-lg border border-gray-200 overflow-auto"
      style={{
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
        overflowWrap: "break-word",
        maxHeight: "280px",
        lineHeight: "1.75",
        minHeight: "48px",
      }}
    >
      {text ? (
        text
      ) : (
        <span className="text-gray-400 italic">لا يوجد وصف</span>
      )}
    </div>
  );
}
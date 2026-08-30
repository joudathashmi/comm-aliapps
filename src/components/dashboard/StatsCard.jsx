import React from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "react-router-dom";

export default function StatsCard({ title, value, icon: Icon, gradient, isLoading, linkTo }) {
  if (isLoading) {
    return (
      <Card className="p-6">
        <Skeleton className="h-20" />
      </Card>
    );
  }

  const content = (
    <Card className="relative overflow-hidden hover-lift bg-white shadow-lg border-none cursor-pointer transition-transform h-[160px] flex flex-col">
      <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r ${gradient}`} />
      <div className="p-6 flex-1 flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${gradient} bg-opacity-10 flex items-center justify-center`}>
            <Icon className={`w-6 h-6 bg-gradient-to-br ${gradient} bg-clip-text text-transparent`} style={{WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundImage: `linear-gradient(to bottom right, currentColor, currentColor)`}} />
          </div>
        </div>
        <div>
          <p className="text-sm font-medium text-gray-600 mb-1">{title}</p>
          <h3 className="text-3xl font-bold text-gray-900">{value}</h3>
        </div>
      </div>
    </Card>
  );

  if (linkTo) {
    return (
      <Link to={linkTo} className="block">
        {content}
      </Link>
    );
  }

  return content;
}
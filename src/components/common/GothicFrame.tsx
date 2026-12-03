import React, { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { dbRepo } from '../../db/ebookfyDb';

export const GothicFrame: React.FC<{
  children: React.ReactNode;
  className?: string;
  crimson?: boolean;
}> = ({ children, className = '', crimson = false }) => {
  return (
    <div
      className={`relative overflow-hidden ${crimson ? 'gothic-panel-crimson' : 'gothic-panel'} ${className}`}
    >
      {/* Subtle gothic corner filigree SVG */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute left-1.5 top-1.5 h-5 w-5 text-[#A89DA2]/35"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      >
        <path d="M2 12V3a1 1 0 0 1 1-1h9" />
        <path d="M5 7c2 0 3-1 3-3" />
      </svg>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute right-1.5 top-1.5 h-5 w-5 rotate-90 text-[#A89DA2]/35"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      >
        <path d="M2 12V3a1 1 0 0 1 1-1h9" />
        <path d="M5 7c2 0 3-1 3-3" />
      </svg>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1.5 left-1.5 h-5 w-5 -rotate-90 text-[#A89DA2]/35"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      >
        <path d="M2 12V3a1 1 0 0 1 1-1h9" />
        <path d="M5 7c2 0 3-1 3-3" />
      </svg>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1.5 right-1.5 h-5 w-5 rotate-180 text-[#A89DA2]/35"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      >
        <path d="M2 12V3a1 1 0 0 1 1-1h9" />
        <path d="M5 7c2 0 3-1 3-3" />
      </svg>
      {children}
    </div>
  );
};

export const WorkCoverImage: React.FC<{
  coverFileId: string | null;
  title: string;
  format: string;
  className?: string;
}> = ({ coverFileId, title, format, className = '' }) => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!coverFileId) {
      setUrl(null);
      return;
    }
    let active = true;
    let objUrl: string | null = null;
    dbRepo.getFile(coverFileId).then((file) => {
      if (!active || !file) return;
      objUrl = URL.createObjectURL(file.blob);
      setUrl(objUrl);
    });
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [coverFileId]);

  if (url) {
    return (
      <img
        src={url}
        alt={`Capa de ${title}`}
        referrerPolicy="no-referrer"
        className={`object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#390D18]/80 via-[#100B0E] to-[#080607] p-1.5 text-center ${className}`}
    >
      <BookOpen className="mb-1 h-5 w-5 shrink-0 text-[#E5092D]/80" />
      <span className="line-clamp-2 w-full break-words text-[10px] font-medium leading-tight text-[#F5EFF1]">
        {title}
      </span>
      <span className="mt-0.5 shrink-0 text-[9px] uppercase tracking-wider text-[#A89DA2]">
        {format}
      </span>
    </div>
  );
};
